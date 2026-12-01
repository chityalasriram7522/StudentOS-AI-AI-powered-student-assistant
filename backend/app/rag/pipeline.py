import logging
import os
import xml.etree.ElementTree as ET
import zipfile
from typing import Any, List, Optional

import chromadb
import tiktoken
from pypdf import PdfReader

from app.config import get_settings
from app.core.llm import embed_texts

logger = logging.getLogger("studentos.rag")

COLLECTION_NAME = "studentos_documents"
DEFAULT_MIN_SIMILARITY = 0.35


def get_chroma_collection():
    settings = get_settings()
    client = chromadb.PersistentClient(path=settings.CHROMA_PATH)
    return client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )


def extract_pdf_pages(file_path: str) -> List[tuple[int, str]]:
    reader = PdfReader(file_path)
    pages: List[tuple[int, str]] = []
    for idx, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if text:
            pages.append((idx, text))
    return pages


def extract_docx_sections(file_path: str) -> List[dict[str, Any]]:
    """Extract meaningful sections from a .docx file without external binary dependencies."""
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    paragraphs: List[str] = []
    with zipfile.ZipFile(file_path) as zf:
        xml_bytes = zf.read("word/document.xml")
    root = ET.fromstring(xml_bytes)
    for p in root.findall(".//w:p", ns):
        texts = [t.text for t in p.findall(".//w:t", ns) if t.text]
        line = "".join(texts).strip()
        if line:
            paragraphs.append(line)

    # Group paragraphs into ~1500-char sections
    sections: List[dict[str, Any]] = []
    buf: List[str] = []
    buf_len = 0
    sec_idx = 1
    for line in paragraphs:
        buf.append(line)
        buf_len += len(line)
        if buf_len >= 1500:
            sections.append({"page": sec_idx, "section": f"Section {sec_idx}", "text": "\n".join(buf)})
            buf = []
            buf_len = 0
            sec_idx += 1
    if buf:
        sections.append({"page": sec_idx, "section": f"Section {sec_idx}", "text": "\n".join(buf)})
    return sections


def extract_txt_sections(file_path: str) -> List[dict[str, Any]]:
    raw = ""
    for enc in ("utf-8", "utf-8-sig", "latin-1"):
        try:
            with open(file_path, "r", encoding=enc) as f:
                raw = f.read()
            break
        except UnicodeDecodeError:
            continue
    blocks = [b.strip() for b in raw.split("\n\n") if b.strip()]
    sections: List[dict[str, Any]] = []
    buf: List[str] = []
    buf_len = 0
    sec_idx = 1
    for block in blocks:
        buf.append(block)
        buf_len += len(block)
        if buf_len >= 1500:
            sections.append({"page": sec_idx, "section": f"Section {sec_idx}", "text": "\n\n".join(buf)})
            buf = []
            buf_len = 0
            sec_idx += 1
    if buf:
        sections.append({"page": sec_idx, "section": f"Section {sec_idx}", "text": "\n\n".join(buf)})
    return sections


def extract_document_sections(file_path: str) -> List[dict[str, Any]]:
    ext = os.path.splitext(file_path)[1].lower()
    if ext == ".pdf":
        return [{"page": p, "section": f"Page {p}", "text": txt} for p, txt in extract_pdf_pages(file_path)]
    if ext == ".docx":
        return extract_docx_sections(file_path)
    if ext == ".txt":
        return extract_txt_sections(file_path)
    raise ValueError(f"Unsupported file extension: {ext}")


def chunk_sections(
    sections: List[dict[str, Any]],
    chunk_tokens: int = 800,
    overlap_tokens: int = 100,
) -> List[dict[str, Any]]:
    try:
        encoding = tiktoken.get_encoding("cl100k_base")
    except Exception:
        encoding = None

    chunks: List[dict[str, Any]] = []
    global_idx = 0

    for sec in sections:
        page_num = int(sec.get("page", 1))
        section_label = str(sec.get("section") or f"Page {page_num}")
        text = sec.get("text", "")
        if encoding is not None:
            tokens = encoding.encode(text)
            if not tokens:
                continue
            start = 0
            step = max(1, chunk_tokens - overlap_tokens)
            while start < len(tokens):
                end = min(len(tokens), start + chunk_tokens)
                chunk_text = encoding.decode(tokens[start:end]).strip()
                if chunk_text:
                    chunks.append(
                        {"chunk_index": global_idx, "page": page_num, "section": section_label, "text": chunk_text}
                    )
                    global_idx += 1
                if end >= len(tokens):
                    break
                start += step
        else:
            words = text.split()
            if not words:
                continue
            word_chunk = max(1, int(chunk_tokens * 0.75))
            word_overlap = max(0, int(overlap_tokens * 0.75))
            step = max(1, word_chunk - word_overlap)
            start = 0
            while start < len(words):
                end = min(len(words), start + word_chunk)
                chunk_text = " ".join(words[start:end]).strip()
                if chunk_text:
                    chunks.append(
                        {"chunk_index": global_idx, "page": page_num, "section": section_label, "text": chunk_text}
                    )
                    global_idx += 1
                if end >= len(words):
                    break
                start += step

    return chunks


def chunk_pages(
    pages: List[tuple[int, str]],
    chunk_tokens: int = 800,
    overlap_tokens: int = 100,
) -> List[dict[str, Any]]:
    sections = [{"page": p, "section": f"Page {p}", "text": txt} for p, txt in pages]
    return chunk_sections(sections, chunk_tokens=chunk_tokens, overlap_tokens=overlap_tokens)


def index_document(
    user_id: int,
    document_id: int,
    filename: str,
    chunks: List[dict[str, Any]],
) -> int:
    if not chunks:
        return 0
    collection = get_chroma_collection()
    texts = [c["text"] for c in chunks]
    embeddings = embed_texts(texts)

    ids = [f"u{user_id}_d{document_id}_c{c['chunk_index']}" for c in chunks]
    metadatas = [
        {
            "user_id": str(user_id),
            "document_id": str(document_id),
            "filename": filename,
            "page": int(c["page"]),
            "section": str(c.get("section") or f"Page {c['page']}"),
            "chunk_index": int(c["chunk_index"]),
        }
        for c in chunks
    ]

    collection.upsert(
        ids=ids,
        documents=texts,
        embeddings=embeddings,
        metadatas=metadatas,
    )
    return len(chunks)


def retrieve_chunks(
    user_id: int,
    query: str,
    document_id: Optional[int] = None,
    top_k: int = 4,
    min_similarity: float = DEFAULT_MIN_SIMILARITY,
) -> List[dict[str, Any]]:
    collection = get_chroma_collection()
    if collection.count() == 0:
        return []

    query_embedding = embed_texts([query])[0]

    if document_id is not None:
        where_filter: dict[str, Any] = {
            "$and": [
                {"user_id": {"$eq": str(user_id)}},
                {"document_id": {"$eq": str(document_id)}},
            ]
        }
    else:
        where_filter = {"user_id": {"$eq": str(user_id)}}

    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=top_k,
        where=where_filter,
        include=["documents", "metadatas", "distances"],
    )

    docs = results.get("documents", [[]])[0]
    metas = results.get("metadatas", [[]])[0]
    dists = results.get("distances", [[]])[0]

    matched: List[dict[str, Any]] = []
    for text, meta, dist in zip(docs, metas, dists):
        similarity = max(0.0, 1.0 - float(dist))
        if similarity < min_similarity:
            continue
        matched.append(
            {
                "document_id": int(meta["document_id"]),
                "filename": str(meta["filename"]),
                "page": int(meta["page"]),
                "section": str(meta.get("section") or f"Page {meta['page']}"),
                "chunk_index": int(meta["chunk_index"]),
                "score": round(similarity, 4),
                "text": text,
            }
        )
    return matched

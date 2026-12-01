import logging
from typing import List, Tuple

import httpx
from pydantic import BaseModel

from app.config import get_settings
from app.core.cache import make_cache_key, ttl_cache_get, ttl_cache_set
from app.core.llm import generate_structured
from app.schemas.opportunities import (
    AIRecommendationItem,
    OpportunityMatchResponse,
    OpportunitySearchRequest,
    VerifiedOpportunityItem,
)

logger = logging.getLogger("studentos.opportunities")

# Verified directory of real, official student portals (no fabricated openings or dates)
VERIFIED_PORTALS: List[dict] = [
    {
        "title": "Google Summer of Code (GSoC)",
        "category": "internship",
        "organization": "Google Open Source",
        "source_url": "https://summerofcode.withgoogle.com/",
        "eligibility": "18+ years old; students and open-source beginners worldwide.",
        "keywords": ["python", "java", "javascript", "c++", "open source", "backend", "ai", "web"],
        "checklist": [
            "Review past accepted mentoring organizations on official portal",
            "Set up local dev environment and submit 1-2 starter pull requests",
            "Draft project proposal before official application window closes",
        ],
    },
    {
        "title": "MLH Fellowship",
        "category": "internship",
        "organization": "Major League Hacking",
        "source_url": "https://fellowship.mlh.io/",
        "eligibility": "Enrolled college/university students or recent grads proficient in at least 1 language.",
        "keywords": ["python", "javascript", "react", "java", "web", "open source", "software"],
        "checklist": [
            "Prepare a clean GitHub code sample you authored",
            "Verify your track (Software Engineering / Production / Web3)",
            "Check cohort dates on fellowship.mlh.io",
        ],
    },
    {
        "title": "Google Student Careers & Internships",
        "category": "internship",
        "organization": "Google",
        "source_url": "https://www.google.com/about/careers/applications/students/",
        "eligibility": "Currently enrolled Bachelor's/Master's/PhD students in CS or related technical field.",
        "keywords": ["java", "python", "c++", "dsa", "software", "cloud", "ml", "ai"],
        "checklist": [
            "Update 1-page resume highlighting CS coursework and projects",
            "Practice DSA (arrays, graphs, DP) in your primary language",
            "Filter openings by location and graduation year on the portal",
        ],
    },
    {
        "title": "Microsoft University Recruiting (Internships)",
        "category": "internship",
        "organization": "Microsoft",
        "source_url": "https://careers.microsoft.com/v2/global/en/students",
        "eligibility": "Pursuing Bachelor's/Master's in CS, Engineering, or related quantitative degree.",
        "keywords": ["java", "python", "c#", "react", "cloud", "azure", "software", "ai"],
        "checklist": [
            "Prepare resume with quantifiable project impact",
            "Review core CS fundamentals (OS, DBMS, OOP, DSA)",
            "Set job alerts for your graduation year on Microsoft Careers",
        ],
    },
    {
        "title": "Amazon Student Programs & Internships",
        "category": "internship",
        "organization": "Amazon",
        "source_url": "https://www.amazon.jobs/en/teams/internships-for-students",
        "eligibility": "Enrolled undergraduate or graduate students in CS/Engineering.",
        "keywords": ["java", "python", "sql", "distributed", "backend", "cloud", "aws"],
        "checklist": [
            "Practice coding + Amazon Leadership Principles behavioral stories",
            "Verify eligible region/graduation date on amazon.jobs",
            "Complete online assessment prep",
        ],
    },
    {
        "title": "Smart India Hackathon (SIH)",
        "category": "hackathon",
        "organization": "Ministry of Education & AICTE (India)",
        "source_url": "https://www.sih.gov.in/",
        "eligibility": "Indian university/college students forming teams via institutional SPOC.",
        "keywords": ["india", "ai", "web", "react", "python", "java", "iot", "cloud"],
        "checklist": [
            "Coordinate with your college SPOC for internal hackathon registration",
            "Select an official problem statement on sih.gov.in",
            "Build a working prototype and presentation deck",
        ],
    },
    {
        "title": "National Scholarship Portal (NSP - India)",
        "category": "scholarship",
        "organization": "Government of India",
        "source_url": "https://scholarships.gov.in/",
        "eligibility": "Eligible Indian students meeting scheme-specific academic/income criteria.",
        "keywords": ["india", "scholarship", "btech", "undergrad", "engineering", "cs"],
        "checklist": [
            "Complete One-Time Registration (OTR) on scholarships.gov.in",
            "Gather institution bonafide certificate & academic transcripts",
            "Verify exact scheme closing date on portal before applying",
        ],
    },
    {
        "title": "DAAD Scholarships (Study & Research in Germany)",
        "category": "scholarship",
        "organization": "DAAD",
        "source_url": "https://www.daad.de/en/studying-in-germany/scholarships/",
        "eligibility": "International students/graduates meeting degree and academic standing rules.",
        "keywords": ["scholarship", "germany", "research", "master", "ai", "cs", "global"],
        "checklist": [
            "Filter DAAD database by home country and academic status",
            "Prepare motivation letter, CV, and faculty recommendation letters",
            "Check exact country-specific deadline in the DAAD database",
        ],
    },
    {
        "title": "GitHub Student Developer Pack",
        "category": "scholarship",
        "organization": "GitHub Education",
        "source_url": "https://education.github.com/pack",
        "eligibility": "Verified enrolled students aged 13+ with a school email or student ID.",
        "keywords": ["student", "cloud", "web", "ai", "react", "python", "java", "global", "remote"],
        "checklist": [
            "Verify academic status with university email or student ID",
            "Redeem free cloud credits, domain, and developer tools",
        ],
    },
]


def _score_portal_match(portal: dict, payload: OpportunitySearchRequest) -> Tuple[int, str]:
    profile_tokens = set(
        [s.strip().lower() for s in (payload.skills + payload.interests)]
        + ([payload.branch.lower()] if payload.branch else [])
        + ([payload.location_preference.lower()] if payload.location_preference else [])
    )
    kw_set = set(portal["keywords"])
    overlap = [kw for kw in kw_set if any(kw in tok or tok in kw for tok in profile_tokens if tok)]
    base = 60 + min(35, len(overlap) * 10)
    if overlap:
        match_note = f"Profile overlap on: {', '.join(sorted(overlap)[:4])}. Verify exact degree/year criteria on official portal."
    else:
        match_note = "General student eligibility matches; verify exact skill/year criteria on official portal."
    return min(95, base), match_note


def _fetch_live_search(payload: OpportunitySearchRequest) -> Tuple[bool, List[VerifiedOpportunityItem], str | None]:
    settings = get_settings()
    if settings.TAVILY_API_KEY:
        try:
            q = f"{payload.category} {' '.join(payload.interests[:2])} {' '.join(payload.skills[:3])} {payload.location_preference} student official application"
            resp = httpx.post(
                "https://api.tavily.com/search",
                json={
                    "api_key": settings.TAVILY_API_KEY,
                    "query": q,
                    "search_depth": "basic",
                    "max_results": 4,
                },
                timeout=6.0,
            )
            if resp.status_code == 200:
                items = []
                for r in resp.json().get("results", []):
                    items.append(
                        VerifiedOpportunityItem(
                            title=r.get("title", "Verified Result")[:200],
                            category=payload.category if payload.category != "all" else "opportunity",
                            organization="Live Web Search (Tavily)",
                            source_url=r.get("url", ""),
                            verification_status="verified_live",
                            deadline="See source link for current deadline",
                            eligibility="Check source page for exact eligibility requirements.",
                            eligibility_match_summary=(r.get("content") or "")[:200],
                            fit_score=80,
                            application_checklist=[
                                "Open the source link to confirm live opening & deadline",
                                "Verify your degree, graduation year, and location eligibility",
                                "Tailor resume and submit before portal closing date",
                            ],
                        )
                    )
                if items:
                    return True, items, None
        except Exception as exc:
            logger.warning("Tavily live search unavailable: %s", exc)

    if settings.LIVE_OPPORTUNITY_SEARCH and payload.category in ("all", "internship"):
        try:
            resp = httpx.get("https://www.arbeitnow.com/api/job-board-api", timeout=5.0)
            if resp.status_code == 200:
                jobs = resp.json().get("data", [])
                skills_low = [s.lower() for s in payload.skills]
                matched_jobs: List[VerifiedOpportunityItem] = []
                for job in jobs:
                    title = job.get("title", "")
                    desc = (job.get("description") or "").lower()
                    if any(w in title.lower() for w in ("intern", "junior", "graduate", "student", "trainee")) or any(
                        sk in desc for sk in skills_low
                    ):
                        matched_jobs.append(
                            VerifiedOpportunityItem(
                                title=title[:200],
                                category="internship",
                                organization=job.get("company_name", "Employer"),
                                source_url=job.get("url", ""),
                                verification_status="verified_live",
                                deadline="See live listing",
                                eligibility=f"Location: {job.get('location', 'Remote/Check listing')}",
                                eligibility_match_summary="Matched from live Arbeitnow public job feed.",
                                fit_score=78,
                                application_checklist=[
                                    "Confirm role level & visa/location rules on source link",
                                    "Update resume to highlight matching skills",
                                    "Apply directly via listing URL",
                                ],
                            )
                        )
                    if len(matched_jobs) >= 4:
                        break
                if matched_jobs:
                    return True, matched_jobs, None
        except Exception as exc:
            logger.warning("Public live feed unavailable: %s", exc)

    limitation = (
        "Live opportunity search API is not configured or unavailable right now. "
        "Showing verified official student portals (check each portal for live cycle deadlines) "
        "separately from AI-generated search guidance — no openings or deadlines were invented."
    )
    return False, [], limitation


def _generate_ai_recommendations(payload: OpportunitySearchRequest) -> List[AIRecommendationItem]:
    class AIRecList(BaseModel):
        items: List[AIRecommendationItem]

    cache_key = make_cache_key("opp_ai_v2", payload.model_dump())
    cached = ttl_cache_get(cache_key)
    if cached is not None:
        return cached

    prompt = (
        "You are an honest AI Opportunity Advisor.\n"
        f"Category: {payload.category}, Branch/Year: {payload.branch or 'CS'}, {payload.year or 'Undergrad'}\n"
        f"Qualifications: {payload.qualifications or 'Enrolled student'}\n"
        f"Skills: {payload.skills}, Interests: {payload.interests}, Location: {payload.location_preference}\n\n"
        "STRICT SAFETY RULES:\n"
        "- NEVER invent specific opening titles, fake URLs, fake eligibility rules, or fake application deadlines.\n"
        "- Instead, generate 3 helpful AI search strategies (`title`, `category`, `target_organizations`, "
        "exact `search_query` the student can run on LinkedIn/job boards/scholarship portals, "
        "1-sentence `why_good_fit`, and a 3-step `prep_checklist`)."
    )
    items = generate_structured(prompt, AIRecList, temperature=0.15, max_output_tokens=1100).items
    for it in items:
        it.verification_status = "ai_recommendation"
    ttl_cache_set(cache_key, items, ttl_seconds=300)
    return items


def find_opportunities(payload: OpportunitySearchRequest) -> OpportunityMatchResponse:
    live_ok, live_items, limitation = _fetch_live_search(payload)

    cat = payload.category.lower()
    portal_items: List[VerifiedOpportunityItem] = []
    for p in VERIFIED_PORTALS:
        if cat != "all" and p["category"] != cat and not (cat == "fellowship" and p["category"] == "internship"):
            continue
        score, match_note = _score_portal_match(p, payload)
        portal_items.append(
            VerifiedOpportunityItem(
                title=p["title"],
                category=p["category"],
                organization=p["organization"],
                source_url=p["source_url"],
                verification_status="verified_portal",
                deadline="Check official portal for current cycle dates",
                eligibility=p["eligibility"],
                eligibility_match_summary=match_note,
                fit_score=score,
                application_checklist=p["checklist"],
            )
        )

    portal_items.sort(key=lambda x: -x.fit_score)
    verified = (live_items + portal_items)[:6]
    ai_recs = _generate_ai_recommendations(payload)

    summary = (
        f"Found {len(verified)} verified source(s) and {len(ai_recs)} AI search recommendations "
        f"for {payload.category} ({payload.location_preference})."
    )
    return OpportunityMatchResponse(
        summary=summary,
        live_search_available=live_ok,
        limitation_notice=limitation,
        verified_opportunities=verified,
        ai_recommendations=ai_recs,
    )

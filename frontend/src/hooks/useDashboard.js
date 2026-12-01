import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '../api/client'

export function useDashboardSummary() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await apiClient.get('/dashboard/summary')).data,
  })
}

export function useDashboardProgress() {
  return useQuery({
    queryKey: ['dashboard-progress'],
    queryFn: async () => (await apiClient.get('/dashboard/progress')).data,
  })
}

export function useOrchestratorChat(onSuccess) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (message) =>
      (await apiClient.post('/chat', { message, session_id: 'dashboard' })).data,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['study-plan'] })
      queryClient.invalidateQueries({ queryKey: ['skill-gaps'] })
      if (onSuccess) onSuccess(data)
    },
  })
}

export function useToggleStudyTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }) =>
      (await apiClient.patch(`/planner/tasks/${id}`, { status })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['study-plan'] })
    },
  })
}

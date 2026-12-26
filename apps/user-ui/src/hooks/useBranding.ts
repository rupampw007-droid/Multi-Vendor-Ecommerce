import { useQuery } from '@tanstack/react-query'
import axiosInstance from '@/utils/axiosInstance'

interface Branding {
  logo?: string
  banner?: string
  banners: { id: string; title: string; image: string }[]
}

export default function useBranding() {
  return useQuery({
    queryKey: ['storefront-branding'],
    staleTime: 60000,
    queryFn: async () => (await axiosInstance.get<Branding>('/product/api/branding')).data,
  }).data
}

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { OrderStatus } from "@/lib/types";

export const useItems = () =>
  useQuery({ queryKey: ["items"], queryFn: api.listItems, staleTime: Infinity });

// Query key includes filter + page, so each combination is cached separately.
export const useOrders = (storeId: string, page: number) =>
  useQuery({
    queryKey: ["orders", storeId, page],
    queryFn: () => api.listOrders(storeId, page),
    placeholderData: keepPreviousData, // keep old rows visible while the next page loads
  });

export const useOrder = (id: string) =>
  useQuery({ queryKey: ["order", id], queryFn: () => api.getOrder(id) });

export function useCreateOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createOrder,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["orders"] }),
  });
}

export function useUpdateStatus(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (status: OrderStatus) => api.updateStatus(id, status),
    onSuccess: (order) => {
      qc.setQueryData(["order", id], order);
      qc.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

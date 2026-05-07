import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';
import {
  createDataModel,
  deleteDataModel,
  updateDataModel,
} from './dataModelsClient';
import type { CreateDataModelInput, UpdateDataModelInput } from './types';

const invalidate = (queryClient: ReturnType<typeof useQueryClient>) => {
  void queryClient.invalidateQueries({ queryKey: ['custom-data-models'] });
  void queryClient.invalidateQueries({ queryKey: ['entity-types'] });
};

export const useCreateDataModel = () => {
  const { db } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateDataModelInput) => {
      if (!db) throw new Error('SDK 未初期化');
      return createDataModel(db, input);
    },
    onSuccess: () => invalidate(queryClient),
  });
};

export const useUpdateDataModel = () => {
  const { db } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      type,
      input,
    }: {
      type: string;
      input: UpdateDataModelInput;
    }) => {
      if (!db) throw new Error('SDK 未初期化');
      return updateDataModel(db, type, input);
    },
    onSuccess: () => invalidate(queryClient),
  });
};

export const useDeleteDataModel = () => {
  const { db } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (type: string) => {
      if (!db) throw new Error('SDK 未初期化');
      await deleteDataModel(db, type);
      return type;
    },
    onSuccess: () => invalidate(queryClient),
  });
};

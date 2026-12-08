import { useMutation } from '@tanstack/react-query';

import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authApi } from '../services/auth.api';
import { useAppDispatch } from '@/store/hooks';
import { setCredentials } from '@/features/auth/store/auth.slice';
import { ROUTES } from '@/shared/constants/routes';
import { parseApiError } from '@/shared/utils/errorHandler';
import type { RegisterPayload } from '../types';

export function useRegister() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  return useMutation({
    mutationFn: (payload: RegisterPayload) => authApi.register(payload),
    onSuccess: (data, variables) => {
      const redirectParam = new URLSearchParams(window.location.search).get('redirect');
      if (variables.role === 'buyer' && data?.user) {
        dispatch(setCredentials({ user: data.user as any }));
        toast.success(`Welcome to AMJSTAR${data.user.name ? `, ${data.user.name}` : ''}!`);
        let target = redirectParam || '/';
        if (!redirectParam && ((data.user as any).referredSupplierStoreUrl || (data.user as any).referredBySupplier)) {
          target = (data.user as any).referredSupplierStoreUrl || `/store/${(data.user as any).referredBySupplier}`;
        }
        navigate(target, { replace: true });
        return;
      }

      toast.success('Account created successfully! Please log in.');
      const target = redirectParam ? `${ROUTES.LOGIN}?redirect=${encodeURIComponent(redirectParam)}` : ROUTES.LOGIN;
      navigate(target);
    },
    onError: (error) => {
      const { message } = parseApiError(error);
      toast.error(message);
    },
  });
}

import React from 'react';
import { useParams } from 'react-router-dom';
import env from '@/config/env';
import PublicStoreFrontSupplier from './PublicStoreFront';
import PublicStorefrontReseller from '@/features/reseller/pages/PublicStorefront';
import NotFound from './NotFound';

const StorefrontDispatcher: React.FC = () => {
  const { idOrSlug } = useParams<{ idOrSlug: string }>();

  // A supplier store either is an ObjectId or ends with a 24-character hex ObjectId
  const isSupplier = /[0-9a-fA-F]{24}$/.test(idOrSlug || '');

  if (isSupplier) {
    return env.IS_DUKAANDAR ? <NotFound /> : <PublicStoreFrontSupplier />;
  }
  if (!env.ENABLE_RESELLER) {
    return <NotFound />;
  }
  return <PublicStorefrontReseller />;
};

export default StorefrontDispatcher;

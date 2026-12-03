import type { RouteObject } from 'react-router-dom';
import { Navigate } from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';
import env from '@/config/env';
import AuthLayout from '@/shared/layout/AuthLayout';
import Login from '@/features/auth/pages/Login';

import Register from '@/features/auth/pages/Register';
import VerifyEmail from '@/features/auth/pages/VerifyEmail';
import Landing from '@/features/landing/pages/Landing';
import ProductDetail from '@/features/product/pages/ProductDetail';
import ProductList from '@/features/product/pages/ProductList';
import AddProduct from '@/features/product/pages/AddProduct';
import AdminLogin from '@/features/admin/pages/AdminLogin';
import StorefrontDispatcher from '@/pages/StorefrontDispatcher';
import SupplierVerifyEmail from '@/features/supplier/pages/VerifyEmail';
import Payment from '@/features/order/pages/Payment';
import Addresses from '@/features/buyer/pages/Addresses';
import About from '@/features/landing/pages/About';
import Buyers from '@/features/landing/pages/Buyers';
import Resellers from '@/features/landing/pages/Resellers';
import DukaandarMarketplace from '@/features/reseller/pages/DukaandarMarketplace';
import DukaandarProductDetail from '@/features/reseller/pages/DukaandarProductDetail';
import DukaandarCart from '@/features/reseller/pages/DukaandarCart';
import DukaandarCheckout from '@/features/reseller/pages/DukaandarCheckout';
import Suppliers from '@/features/landing/pages/Suppliers';
import Contact from '@/features/landing/pages/Contact';
import Terms from '@/features/landing/pages/Terms';
import Privacy from '@/features/landing/pages/Privacy';
import RefundPolicy from '@/features/landing/pages/RefundPolicy';
import Careers from '@/features/landing/pages/Careers';
import JobDetail from '@/features/landing/pages/JobDetail';
import VerifiedManufacturers from '@/features/landing/pages/VerifiedManufacturers';
import HelpBuyers from '@/features/landing/pages/HelpBuyers';
import HelpSuppliers from '@/features/landing/pages/HelpSuppliers';
import HelpResellers from '@/features/landing/pages/HelpResellers';
import Cart from '@/features/buyer/pages/Cart';
import Checkout from '@/features/order/pages/Checkout';

export const publicRoutes: RouteObject[] = [
  {
    path: ROUTES.HOME,
    element: env.IS_DUKAANDAR ? <DukaandarMarketplace /> : <Landing />,
  },
  {
    path: '/dukaandar/product/:partnershipId',
    element: <DukaandarProductDetail />,
  },
  {
    path: '/dukaandar/cart',
    element: <DukaandarCart />,
  },
  {
    path: '/dukaandar/checkout',
    element: <DukaandarCheckout />,
  },
  {
    path: '/about',
    element: <About />,
  },
  {
    path: ROUTES.BUYERS,
    element: <Buyers />,
  },
  // Reseller moved to the Dukaandar site — see M7-01.
  ...(env.ENABLE_RESELLER ? [{
    path: ROUTES.RESELLERS,
    element: <Resellers />,
  }] : []),
  {
    path: ROUTES.SUPPLIERS,
    element: <Suppliers />,
  },
  {
    path: '/contact',
    element: <Contact />,
  },
  {
    path: '/post-requirement',
    element: <Navigate to="/#post-requirement-section" replace />,
  },
  {
    path: '/terms',
    element: <Terms />,
  },
  {
    path: '/privacy',
    element: <Privacy />,
  },
  {
    path: '/refund',
    element: <RefundPolicy />,
  },
  {
    path: '/careers',
    element: <Careers />,
  },
  {
    path: '/careers/:id',
    element: <JobDetail />,
  },
  {
    path: '/verified-manufacturers',
    element: env.IS_DUKAANDAR ? <DukaandarMarketplace /> : <VerifiedManufacturers />,
  },
  {
    path: '/help/buyers',
    element: <HelpBuyers />,
  },
  {
    path: '/help/suppliers',
    element: <HelpSuppliers />,
  },
  ...(env.ENABLE_RESELLER ? [{
    path: '/help/resellers',
    element: <HelpResellers />,
  }] : []),
  {
    element: <AuthLayout />,
    children: [
      {
        path: ROUTES.LOGIN,
        element: <Login />,
      },
      {
        path: ROUTES.REGISTER,
        element: <Register />,
      },
    ],
  },
  {
    path: ROUTES.PRODUCT_LIST,
    element: env.IS_DUKAANDAR ? <DukaandarMarketplace /> : <ProductList />,
  },
  {
    path: ROUTES.PRODUCT_DETAIL,
    element: env.IS_DUKAANDAR ? <DukaandarMarketplace /> : <ProductDetail />,
  },
  {
    path: '/product/:id',
    element: env.IS_DUKAANDAR ? <DukaandarMarketplace /> : <ProductDetail />,
  },
  {
    path: '/products/add', // Temporarily public for testing
    element: <AddProduct />,
  },
  {
    path: '/verify-email',
    element: <VerifyEmail />,
  },
  {
    path: '/admin/login',
    element: <AdminLogin />,
  },
  {
    path: '/store/:idOrSlug',
    element: <StorefrontDispatcher />,
  },
  {
    path: '/verify-supplier-email',
    element: <SupplierVerifyEmail />,
  },
  {
    path: ROUTES.CART,
    element: <Cart />,
  },
  {
    path: ROUTES.CHECKOUT,
    element: <Checkout />,
  },
  {
    path: ROUTES.PAYMENT,
    element: <Payment />,
  },
  {
    path: ROUTES.ADDRESSES,
    element: <Addresses />,
  }
];

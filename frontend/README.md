# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## Backend API context layer

The frontend uses Axios through `src/api/apiClient.js`. Set `VITE_API_BASE_URL` in the frontend environment to the backend API root (for example, `http://localhost:5000/api`). If unset, that local URL is used. Bearer tokens are attached automatically; a `401` clears the saved session. `src/api/requestWithToast.js` centralizes API success/error toasts.

Contexts are grouped by backend feature rather than creating one context per individual endpoint:

- `UserProvider` / `useUser` in `src/context/UserContext.jsx` and `src/hooks/useUser.js`: login, dealer registration, logout, password flows, and admin dealer approval.
- `CatalogProvider` / `useCatalog` in `src/context/CatalogContext.jsx` and `src/hooks/useCatalog.js`: public products/categories and admin product/category management, including multiple product image uploads.
- `InquiryProvider` / `useInquiries` in `src/context/InquiryContext.jsx` and `src/hooks/useInquiries.js`: buyer/dealer inquiry submission and admin inquiry list, status updates, and email retries.

`AppProviders` composes the contexts, and `main.jsx` mounts it with the global `react-hot-toast` toaster. Import hooks from `src/hooks`; for example, `const { login } = useUser()`.

The dealer login button supports sign-in, dealer registration, and forgot-password OTP/reset flows. Registration collects the model's public dealer fields (`fullName`, `businessName`, `email`, optional `phone`, and `password`); approval status and password hashes are controlled by the backend.

## Admin panel

The admin interface is served for hostnames beginning with `admin.` (for example, `admin.example.com`) and for the local `/admin` path. The login form uses the existing auth API; admin endpoints remain protected by backend authentication and authorization middleware. Configure the deployment provider's DNS and SPA fallback so the admin hostname serves this same frontend. Local testing can use `http://localhost:5173/admin`.

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

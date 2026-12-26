import { useCallback, useMemo, useState } from 'react'
import apiClient from '../api/apiClient'
import requestWithToast from '../api/requestWithToast'
import CatalogContext from './catalogContextValue'

const createProductFormData = (product, images) => {
  const formData = new FormData()

  Object.entries(product).forEach(([key, value]) => {
    if (value === undefined || value === null) {
      return
    }

    formData.append(
      key,
      typeof value === 'object' ? JSON.stringify(value) : String(value),
    )
  })

  images.forEach((image) => formData.append('images', image))
  return formData
}

export function CatalogProvider({ children }) {
  const [products, setProducts] = useState([])
  const [pagination, setPagination] = useState(null)
  const [product, setProduct] = useState(null)
  const [adminProducts, setAdminProducts] = useState([])
  const [adminProduct, setAdminProduct] = useState(null)
  const [categories, setCategories] = useState([])
  const [adminCategories, setAdminCategories] = useState([])

  const getCategories = useCallback(async () => {
    const data = await requestWithToast(() => apiClient.get('/categories'))
    setCategories(data.categories)
    return data.categories
  }, [])

  const getAdminCategories = useCallback(async () => {
    const data = await requestWithToast(() => apiClient.get('/admin/categories'))
    setAdminCategories(data.categories)
    return data.categories
  }, [])

  const createCategory = useCallback(async (details) => {
    const data = await requestWithToast(
      () => apiClient.post('/admin/categories', details),
      { successMessage: (result) => result.message || 'Category created.' },
    )
    setAdminCategories((current) => [...current, data.category])
    setCategories((current) => [...current, data.category])
    return data.category
  }, [])

  const getProducts = useCallback(async (params = {}) => {
    const data = await requestWithToast(() =>
      apiClient.get('/products', { params }),
    )
    setProducts(data.products)
    setPagination(data.pagination)
    return data
  }, [])

  const getProductBySlug = useCallback(async (slug) => {
    const data = await requestWithToast(() =>
      apiClient.get(`/products/${encodeURIComponent(slug)}`),
    )
    setProduct(data.product)
    return data.product
  }, [])

  const getAdminProducts = useCallback(async (params = {}) => {
    const data = await requestWithToast(() =>
      apiClient.get('/admin/products', { params }),
    )
    setAdminProducts(data.products)
    setPagination(data.pagination)
    return data
  }, [])

  const getAdminProduct = useCallback(async (productId) => {
    const data = await requestWithToast(() =>
      apiClient.get(`/admin/products/${productId}`),
    )
    setAdminProduct(data.product)
    return data.product
  }, [])

  const createProduct = useCallback(async (details, imageFiles = []) => {
    const images = Array.from(imageFiles)
    const body = images.length
      ? createProductFormData(details, images)
      : details
    const data = await requestWithToast(
      () => apiClient.post('/admin/products', body),
      { successMessage: (result) => result.message || 'Product created.' },
    )
    setAdminProducts((current) => [data.product, ...current])
    return data.product
  }, [])

  const updateProduct = useCallback(async (productId, updates, imageFiles = []) => {
    const images = Array.from(imageFiles)
    const body = images.length
      ? createProductFormData(updates, images)
      : updates
    const data = await requestWithToast(
      () => apiClient.put(`/admin/products/${productId}`, body),
      { successMessage: (result) => result.message || 'Product updated.' },
    )
    setAdminProduct(data.product)
    setAdminProducts((current) =>
      current.map((item) => (item._id === productId ? data.product : item)),
    )
    return data.product
  }, [])

  const deleteProduct = useCallback(async (productId) => {
    const data = await requestWithToast(
      () => apiClient.delete(`/admin/products/${productId}`),
      { successMessage: (result) => result.message || 'Product archived.' },
    )
    setAdminProducts((current) =>
      current.map((item) =>
        item._id === productId ? data.product : item,
      ),
    )
    return data.product
  }, [])

  const value = useMemo(() => ({
    products,
    pagination,
    product,
    adminProducts,
    adminProduct,
    categories,
    adminCategories,
    getCategories,
    getAdminCategories,
    createCategory,
    getProducts,
    getProductBySlug,
    getAdminProducts,
    getAdminProduct,
    createProduct,
    updateProduct,
    deleteProduct,
  }), [
    products,
    pagination,
    product,
    adminProducts,
    adminProduct,
    categories,
    adminCategories,
    getCategories,
    getAdminCategories,
    createCategory,
    getProducts,
    getProductBySlug,
    getAdminProducts,
    getAdminProduct,
    createProduct,
    updateProduct,
    deleteProduct,
  ])

  return (
    <CatalogContext.Provider value={value}>
      {children}
    </CatalogContext.Provider>
  )
}

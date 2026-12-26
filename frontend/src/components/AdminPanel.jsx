import { useCallback, useEffect, useState } from 'react'
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  ClipboardList,
  FolderPlus,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  Pencil,
  Plus,
  RotateCw,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useCatalog } from '../hooks/useCatalog'
import { useInquiries } from '../hooks/useInquiries'
import { useUser } from '../hooks/useUser'
import './AdminPanel.css'

const NAV_ITEMS = [
  { id: 'products', label: 'Products', Icon: Package },
  { id: 'categories', label: 'Categories', Icon: FolderPlus },
  { id: 'dealers', label: 'Dealer requests', Icon: Users },
  { id: 'inquiries', label: 'Inquiries', Icon: ClipboardList },
]

const initialVariant = () => ({
  sku: '',
  name: '',
  retail: '',
  dealer: '',
  stockQuantity: '0',
  attributes: '{}',
})

const productDraft = (product) => ({
  name: product?.name || '',
  slug: product?.slug || '',
  description: product?.description || '',
  category: product?.category?._id || product?.category || '',
  currency: product?.currency || 'INR',
  variants: product?.variants?.length
    ? product.variants.map((variant) => ({
        sku: variant.sku || '',
        name: variant.name || '',
        retail: String(variant.prices?.retail ?? ''),
        dealer: String(variant.prices?.dealer ?? ''),
        stockQuantity: String(variant.stockQuantity ?? 0),
        attributes: JSON.stringify(variant.attributes || {}, null, 2),
      }))
    : [initialVariant()],
})

const errorText = (error) =>
  error.response?.data?.message || error.message || 'Something went wrong.'

function AdminPanel() {
  const {
    forgotPassword,
    isAdmin,
    isAuthenticated,
    login,
    logout,
    resetPassword,
    user,
  } = useUser()
  const [section, setSection] = useState('products')
  const [changePasswordOpen, setChangePasswordOpen] = useState(false)

  if (!isAuthenticated) {
    return (
      <AdminLogin
        forgotPassword={forgotPassword}
        onLogin={login}
        resetPassword={resetPassword}
      />
    )
  }

  if (!isAdmin) {
    return (
      <main className="admin-auth-page">
        <section className="admin-auth-card">
          <ShieldCheck size={30} strokeWidth={1.4} />
          <p className="eyebrow">HariVitthal Industries I Pvt. Ltd.</p>
          <h1>Admin access required</h1>
          <p>Sign in with an administrator account to open this panel.</p>
          <button className="admin-button admin-button-dark" onClick={logout} type="button">
            <LogOut size={16} /> Sign out
          </button>
        </section>
      </main>
    )
  }

  const activeItem = NAV_ITEMS.find((item) => item.id === section)

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <a aria-label="HariVitthal Industries I Pvt Ltd. admin home" className="admin-brand" href="/">
          <span className="admin-brand-mark">H</span>
          <span>
            <strong>HARIVITTHAL</strong>
            <small>ADMINISTRATION</small>
          </span>
        </a>
        <nav aria-label="Admin sections" className="admin-nav">
          {NAV_ITEMS.map(({ id, label, Icon }) => (
            <button
              aria-current={section === id ? 'page' : undefined}
              className={section === id ? 'admin-nav-active' : ''}
              key={id}
              onClick={() => setSection(id)}
              type="button"
            >
              <Icon size={18} strokeWidth={1.7} />
              {label}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <button onClick={() => setChangePasswordOpen(true)} type="button">
            <ShieldCheck size={17} /> Change password
          </button>
          <button onClick={logout} type="button">
            <LogOut size={17} /> Sign out
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="eyebrow">HariVitthal Industries I Pvt. Ltd.</p>
            <h1>{activeItem?.label || 'Admin panel'}</h1>
          </div>
          <span className="admin-user">{user?.email}</span>
        </header>

        <div className="admin-content">
          {section === 'products' && <ProductsPanel />}
          {section === 'categories' && <CategoriesPanel />}
          {section === 'dealers' && <DealerRequestsPanel />}
          {section === 'inquiries' && <InquiriesPanel />}
        </div>
      </main>

      {changePasswordOpen && (
        <ChangePasswordDialog onClose={() => setChangePasswordOpen(false)} />
      )}
    </div>
  )
}

function AdminLogin({ forgotPassword, onLogin, resetPassword }) {
  const [mode, setMode] = useState('login')
  const [fields, setFields] = useState({
    email: '',
    password: '',
    otp: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const mismatch =
    mode === 'reset' &&
    fields.confirmPassword.length > 0 &&
    fields.newPassword !== fields.confirmPassword

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    try {
      if (mode === 'login') {
        await onLogin({ email: fields.email, password: fields.password })
      } else if (mode === 'forgot') {
        await forgotPassword(fields.email.trim())
        setMode('reset')
      } else if (!mismatch) {
        await resetPassword({
          email: fields.email.trim(),
          otp: fields.otp.trim(),
          newPassword: fields.newPassword,
        })
        setFields((current) => ({
          ...current,
          password: '',
          otp: '',
          newPassword: '',
          confirmPassword: '',
        }))
        setMode('login')
      }
    } catch {
      // The auth context displays the API error.
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card">
        <a aria-label="HariVitthal Industries I Pvt. Ltd. home" className="admin-brand" href="/">
          <span className="admin-brand-mark">H</span>
          <span>
            <strong>HARIVITTHAL</strong>
            <small>ADMINISTRATION</small>
          </span>
        </a>
        <p className="eyebrow">Secure admin access</p>
        <h1>
          {mode === 'login' ? 'Sign in' : mode === 'forgot' ? 'Reset password' : 'Enter your code'}
        </h1>
        <form className="admin-form" onSubmit={handleSubmit}>
          <label>
            Email address
            <input
              autoComplete="username"
              maxLength={254}
              onChange={(event) =>
                setFields((current) => ({ ...current, email: event.target.value }))
              }
              required
              type="email"
              value={fields.email}
            />
          </label>
          {mode === 'login' && (
            <>
              <label>
                Password
                <input
                  autoComplete="current-password"
                  maxLength={72}
                  onChange={(event) =>
                    setFields((current) => ({ ...current, password: event.target.value }))
                  }
                  required
                  type="password"
                  value={fields.password}
                />
              </label>
              <button
                className="auth-text-button"
                onClick={() => setMode('forgot')}
                type="button"
              >
                Forgot password?
              </button>
            </>
          )}
          {mode === 'reset' && (
            <>
              <p className="auth-note">Enter the 6-digit code sent to {fields.email}.</p>
              <label>
                Reset code
                <input
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  maxLength={6}
                  minLength={6}
                  onChange={(event) => setFields((current) => ({ ...current, otp: event.target.value }))}
                  pattern="[0-9]{6}"
                  required
                  value={fields.otp}
                />
              </label>
              <label>
                New password
                <input
                  autoComplete="new-password"
                  maxLength={72}
                  minLength={8}
                  onChange={(event) => setFields((current) => ({ ...current, newPassword: event.target.value }))}
                  required
                  type="password"
                  value={fields.newPassword}
                />
              </label>
              <label>
                Confirm new password
                <input
                  autoComplete="new-password"
                  maxLength={72}
                  minLength={8}
                  onChange={(event) => setFields((current) => ({ ...current, confirmPassword: event.target.value }))}
                  required
                  type="password"
                  value={fields.confirmPassword}
                />
              </label>
              {mismatch && <p className="admin-form-error" role="alert">Passwords do not match.</p>}
            </>
          )}
          {mode === 'forgot' && (
            <p className="auth-note">
              If an active admin account exists, a reset code will be sent to this email.
            </p>
          )}
          <button
            className="admin-button admin-button-dark admin-button-full"
            disabled={isSubmitting || mismatch}
            type="submit"
          >
            {isSubmitting
              ? 'Please wait…'
              : mode === 'login'
                ? 'Sign in'
                : mode === 'forgot'
                  ? 'Send reset code'
                  : 'Reset password'}
          </button>
          {mode !== 'login' && (
            <button
              className="auth-text-button"
              onClick={() => setMode(mode === 'reset' ? 'forgot' : 'login')}
              type="button"
            >
              {mode === 'reset' ? 'Back' : 'Return to sign in'}
            </button>
          )}
        </form>
      </section>
    </main>
  )
}

function ProductsPanel() {
  const {
    adminCategories,
    adminProducts,
    deleteProduct,
    getAdminCategories,
    getAdminProducts,
    updateProduct,
  } = useCatalog()
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [editorProduct, setEditorProduct] = useState(undefined)

  const loadProducts = useCallback(async () => {
    setIsLoading(true)
    setLoadError('')
    try {
      const result = await getAdminProducts({ page, limit: 20 })
      setPagination(result.pagination)
    } catch (error) {
      setLoadError(errorText(error))
    } finally {
      setIsLoading(false)
    }
  }, [getAdminProducts, page])

  useEffect(() => {
    let isMounted = true
    getAdminProducts({ page, limit: 20 })
      .then((result) => {
        if (isMounted) {
          setPagination(result.pagination)
          setLoadError('')
        }
      })
      .catch((error) => {
        if (isMounted) setLoadError(errorText(error))
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [getAdminProducts, page])

  useEffect(() => {
    getAdminCategories().catch(() => {})
  }, [getAdminCategories])

  const handleArchive = async (product) => {
    if (product.isActive && !window.confirm(`Archive "${product.name}"?`)) return
    try {
      if (product.isActive) {
        await deleteProduct(product._id)
      } else {
        await updateProduct(product._id, { isActive: true })
      }
    } catch {
      // The catalog context displays the API error.
    }
  }

  const handleSaved = async () => {
    setEditorProduct(undefined)
    await loadProducts()
  }

  return (
    <section className="admin-section">
      <div className="admin-section-heading">
        <div>
          <h2>Product catalog</h2>
          <p>Add products, set retail and dealer rates, and manage images.</p>
        </div>
        <button
          className="admin-button admin-button-dark"
          onClick={() => setEditorProduct(null)}
          type="button"
        >
          <Plus size={16} /> Add product
        </button>
      </div>

      {loadError ? (
        <AdminError message={loadError} onRetry={loadProducts} />
      ) : isLoading ? (
        <AdminLoading />
      ) : adminProducts.length === 0 ? (
        <AdminEmpty message="No products yet. Add the first product to your catalog." />
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Variants</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {adminProducts.map((product) => (
                  <tr key={product._id}>
                    <td>
                      <strong>{product.name}</strong>
                      <span>{product.slug}</span>
                    </td>
                    <td>{product.category?.name || '—'}</td>
                    <td>{product.variants?.length || 0}</td>
                    <td>
                      <span className={`admin-status ${product.isActive ? 'status-active' : 'status-muted'}`}>
                        {product.isActive ? 'Active' : 'Archived'}
                      </span>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          aria-label={`Edit ${product.name}`}
                          className="admin-icon-button"
                          onClick={() => setEditorProduct(product)}
                          type="button"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          aria-label={`${product.isActive ? 'Archive' : 'Restore'} ${product.name}`}
                          className="admin-icon-button"
                          onClick={() => void handleArchive(product)}
                          type="button"
                        >
                          {product.isActive ? <Archive size={16} /> : <RotateCw size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPagination
            page={page}
            pages={pagination?.pages || 1}
            setPage={setPage}
          />
        </>
      )}

      {editorProduct !== undefined && (
        <ProductEditor
          categories={adminCategories.filter((category) => category.isActive)}
          onClose={() => setEditorProduct(undefined)}
          onSaved={handleSaved}
          product={editorProduct}
        />
      )}
    </section>
  )
}

function ProductEditor({ categories, onClose, onSaved, product }) {
  const { createProduct, updateProduct } = useCatalog()
  const [form, setForm] = useState(() => productDraft(product))
  const [imageFiles, setImageFiles] = useState([])
  const [keepImageIds, setKeepImageIds] = useState(
    () => product?.images?.map((image) => image.publicId).filter(Boolean) || [],
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  const updateVariant = (index, field, value) => {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, variantIndex) =>
        variantIndex === index ? { ...variant, [field]: value } : variant,
      ),
    }))
  }

  const addVariant = () => {
    setForm((current) => ({ ...current, variants: [...current.variants, initialVariant()] }))
  }

  const removeVariant = (index) => {
    setForm((current) => ({
      ...current,
      variants: current.variants.filter((_, variantIndex) => variantIndex !== index),
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!form.variants.length) {
      toast.error('Add at least one product variant.')
      return
    }
    if (keepImageIds.length + imageFiles.length > 10) {
      toast.error('A product can have at most 10 images.')
      return
    }

    let variants
    try {
      variants = form.variants.map((variant) => {
        const attributes = JSON.parse(variant.attributes || '{}')
        if (
          !attributes ||
          Array.isArray(attributes) ||
          typeof attributes !== 'object' ||
          Object.values(attributes).some((value) => typeof value !== 'string')
        ) {
          throw new Error('Variant attributes must be a JSON object with text values.')
        }
        return {
          sku: variant.sku.trim(),
          name: variant.name.trim(),
          attributes,
          prices: {
            retail: Number(variant.retail),
            dealer: Number(variant.dealer),
          },
          stockQuantity: Number(variant.stockQuantity),
        }
      })
    } catch (error) {
      toast.error(error.message === 'Unexpected end of JSON input'
        ? 'Variant attributes must contain valid JSON.'
        : error.message)
      return
    }

    setIsSubmitting(true)
    try {
      const details = {
        name: form.name.trim(),
        ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
        description: form.description.trim(),
        category: form.category,
        currency: form.currency.trim().toUpperCase(),
        variants,
        ...(product ? { keepImagePublicIds: keepImageIds } : {}),
      }
      if (product) {
        await updateProduct(product._id, details, imageFiles)
      } else {
        await createProduct(details, imageFiles)
      }
      await onSaved()
    } catch {
      // The catalog context displays the API error.
    } finally {
      setIsSubmitting(false)
    }
  }

  const toggleImage = (publicId) => {
    setKeepImageIds((current) =>
      current.includes(publicId)
        ? current.filter((id) => id !== publicId)
        : [...current, publicId],
    )
  }

  return (
    <div className="admin-modal-backdrop">
      <section aria-labelledby="product-editor-title" aria-modal="true" className="admin-modal" role="dialog">
        <header className="admin-modal-heading">
          <div>
            <p className="eyebrow">{product ? 'Edit catalog item' : 'New catalog item'}</p>
            <h2 id="product-editor-title">{product ? 'Update product' : 'Add product'}</h2>
          </div>
          <button aria-label="Close product editor" className="admin-icon-button" onClick={onClose} type="button">
            <X size={19} />
          </button>
        </header>

        <form className="admin-form admin-product-form" onSubmit={handleSubmit}>
          <div className="admin-form-grid">
            <label>
              Product name
              <input maxLength={160} name="name" onChange={updateField} required value={form.name} />
            </label>
            <label>
              Category
              <select name="category" onChange={updateField} required value={form.category}>
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option key={category._id} value={category._id}>{category.name}</option>
                ))}
              </select>
            </label>
            <label>
              Slug <span>(optional)</span>
              <input maxLength={180} name="slug" onChange={updateField} value={form.slug} />
            </label>
            <label>
              Currency
              <input maxLength={3} minLength={3} name="currency" onChange={updateField} required value={form.currency} />
            </label>
          </div>
          <label>
            Description
            <textarea maxLength={5000} name="description" onChange={updateField} rows={3} value={form.description} />
          </label>

          <div className="admin-subsection-heading">
            <h3>Pricing variants</h3>
            <button className="admin-button admin-button-light admin-button-small" onClick={addVariant} type="button">
              <Plus size={15} /> Add variant
            </button>
          </div>
          {form.variants.map((variant, index) => (
            <fieldset className="variant-fieldset" key={`variant-${index}`}>
              <legend>Variant {index + 1}</legend>
              <div className="admin-form-grid variant-grid">
                <label>
                  SKU
                  <input
                    maxLength={64}
                    onChange={(event) => updateVariant(index, 'sku', event.target.value)}
                    required
                    value={variant.sku}
                  />
                </label>
                <label>
                  Variant name
                  <input
                    maxLength={120}
                    onChange={(event) => updateVariant(index, 'name', event.target.value)}
                    required
                    value={variant.name}
                  />
                </label>
                <label>
                  Retail price
                  <input
                    min="0"
                    onChange={(event) => updateVariant(index, 'retail', event.target.value)}
                    required
                    step="0.01"
                    type="number"
                    value={variant.retail}
                  />
                </label>
                <label>
                  Dealer price
                  <input
                    min="0"
                    onChange={(event) => updateVariant(index, 'dealer', event.target.value)}
                    required
                    step="0.01"
                    type="number"
                    value={variant.dealer}
                  />
                </label>
                <label>
                  Stock quantity
                  <input
                    min="0"
                    onChange={(event) => updateVariant(index, 'stockQuantity', event.target.value)}
                    required
                    step="1"
                    type="number"
                    value={variant.stockQuantity}
                  />
                </label>
                <label className="variant-attributes">
                  Attributes <span>(JSON, optional)</span>
                  <textarea
                    onChange={(event) => updateVariant(index, 'attributes', event.target.value)}
                    rows={2}
                    value={variant.attributes}
                  />
                </label>
              </div>
              {form.variants.length > 1 && (
                <button className="admin-text-button admin-danger-text" onClick={() => removeVariant(index)} type="button">
                  <Trash2 size={14} /> Remove variant
                </button>
              )}
            </fieldset>
          ))}

          {product?.images?.length > 0 && (
            <fieldset className="admin-image-fieldset">
              <legend>Current images</legend>
              <div className="admin-image-list">
                {product.images.map((image) => (
                  <label className="admin-image-choice" key={image.publicId || image.url}>
                    <input
                      checked={!image.publicId || keepImageIds.includes(image.publicId)}
                      disabled={!image.publicId}
                      onChange={() => toggleImage(image.publicId)}
                      type="checkbox"
                    />
                    <img alt={image.alt || product.name} src={image.url} />
                    <span>{image.alt || product.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <label>
            Add images <span>(up to 10 total)</span>
            <input
              accept="image/*"
              multiple
              onChange={(event) => setImageFiles(Array.from(event.target.files || []))}
              type="file"
            />
          </label>

          <div className="admin-form-actions">
            <button className="admin-button admin-button-light" onClick={onClose} type="button">Cancel</button>
            <button className="admin-button admin-button-dark" disabled={isSubmitting} type="submit">
              {isSubmitting ? 'Saving…' : product ? 'Save changes' : 'Create product'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function CategoriesPanel() {
  const { adminCategories, createCategory, getAdminCategories } = useCatalog()
  const [form, setForm] = useState({ name: '', slug: '', description: '', parent: '' })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let isMounted = true
    getAdminCategories()
      .then(() => {
        if (isMounted) setLoadError('')
      })
      .catch((error) => {
        if (isMounted) setLoadError(errorText(error))
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [getAdminCategories])

  const loadCategories = async () => {
    setIsLoading(true)
    setLoadError('')
    try {
      await getAdminCategories()
    } catch (error) {
      setLoadError(errorText(error))
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    try {
      await createCategory({
        name: form.name.trim(),
        ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
        description: form.description.trim(),
        parent: form.parent || null,
      })
      setForm({ name: '', slug: '', description: '', parent: '' })
    } catch {
      // The catalog context displays the API error.
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="admin-section">
      <div className="admin-section-heading">
        <div>
          <h2>Categories</h2>
          <p>Organize the storefront collections.</p>
        </div>
      </div>

      <form className="admin-form admin-category-form" onSubmit={handleSubmit}>
        <label>
          Category name
          <input
            maxLength={100}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            required
            value={form.name}
          />
        </label>
        <label>
          Slug <span>(optional)</span>
          <input
            maxLength={120}
            onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value }))}
            value={form.slug}
          />
        </label>
        <label>
          Parent category <span>(optional)</span>
          <select
            onChange={(event) => setForm((current) => ({ ...current, parent: event.target.value }))}
            value={form.parent}
          >
            <option value="">None</option>
            {adminCategories.filter((category) => category.isActive).map((category) => (
              <option key={category._id} value={category._id}>{category.name}</option>
            ))}
          </select>
        </label>
        <label>
          Description
          <textarea
            maxLength={1000}
            onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
            rows={3}
            value={form.description}
          />
        </label>
        <button className="admin-button admin-button-dark" disabled={isSubmitting} type="submit">
          <Plus size={16} /> {isSubmitting ? 'Adding…' : 'Add category'}
        </button>
      </form>

      {loadError ? (
        <AdminError message={loadError} onRetry={loadCategories} />
      ) : isLoading ? (
        <AdminLoading />
      ) : adminCategories.length === 0 ? (
        <AdminEmpty message="No categories yet." />
      ) : (
        <div className="admin-category-list">
          {adminCategories.map((category) => (
            <div className="admin-category-item" key={category._id}>
              <span className="admin-category-icon"><FolderPlus size={17} /></span>
              <div>
                <strong>{category.name}</strong>
                <span>{category.slug}{category.parent?.name ? ` · under ${category.parent.name}` : ''}</span>
              </div>
              <span className={`admin-status ${category.isActive ? 'status-active' : 'status-muted'}`}>
                {category.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function DealerRequestsPanel() {
  const { getPendingDealers, reviewDealer } = useUser()
  const [dealers, setDealers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [rejectingId, setRejectingId] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')
  const [busyId, setBusyId] = useState('')

  const loadDealers = useCallback(async () => {
    setIsLoading(true)
    setLoadError('')
    try {
      const data = await getPendingDealers()
      setDealers(data.dealers)
    } catch (error) {
      setLoadError(errorText(error))
    } finally {
      setIsLoading(false)
    }
  }, [getPendingDealers])

  useEffect(() => {
    let isMounted = true
    getPendingDealers()
      .then((data) => {
        if (isMounted) {
          setDealers(data.dealers)
          setLoadError('')
        }
      })
      .catch((error) => {
        if (isMounted) setLoadError(errorText(error))
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [getPendingDealers])

  const handleReview = async (dealerId, decision) => {
    setBusyId(dealerId)
    try {
      await reviewDealer(
        dealerId,
        decision,
        decision === 'rejected' ? rejectionReason.trim() : undefined,
      )
      setDealers((current) => current.filter((dealer) => dealer._id !== dealerId))
      setRejectingId('')
      setRejectionReason('')
    } catch {
      // The user context displays the API error.
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="admin-section">
      <div className="admin-section-heading">
        <div>
          <h2>Dealer applications</h2>
          <p>Approve or reject requests for dealer access.</p>
        </div>
        <button className="admin-icon-button" onClick={() => void loadDealers()} type="button" aria-label="Refresh dealer applications">
          <RotateCw size={17} />
        </button>
      </div>
      {loadError ? (
        <AdminError message={loadError} onRetry={loadDealers} />
      ) : isLoading ? (
        <AdminLoading />
      ) : dealers.length === 0 ? (
        <AdminEmpty message="There are no pending dealer applications." />
      ) : (
        <div className="admin-card-list">
          {dealers.map((dealer) => (
            <article className="admin-request-card" key={dealer._id}>
              <div className="admin-request-heading">
                <div>
                  <h3>{dealer.businessName}</h3>
                  <p>{dealer.fullName}</p>
                </div>
                <span className="admin-status status-pending">Pending</span>
              </div>
              <div className="admin-contact-details">
                <a href={`mailto:${dealer.email}`}><Mail size={15} /> {dealer.email}</a>
                {dealer.phone && <a href={`tel:${dealer.phone}`}>{dealer.phone}</a>}
                <span>Applied {new Date(dealer.dealerApproval?.submittedAt || dealer.createdAt).toLocaleDateString()}</span>
              </div>
              {rejectingId === dealer._id ? (
                <div className="admin-reject-form">
                  <label>
                    Rejection reason <span>(optional)</span>
                    <input
                      maxLength={1000}
                      onChange={(event) => setRejectionReason(event.target.value)}
                      value={rejectionReason}
                    />
                  </label>
                  <button
                    className="admin-button admin-button-danger"
                    disabled={busyId === dealer._id}
                    onClick={() => void handleReview(dealer._id, 'rejected')}
                    type="button"
                  >
                    Reject request
                  </button>
                  <button className="admin-button admin-button-light" onClick={() => setRejectingId('')} type="button">
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="admin-form-actions">
                  <button
                    className="admin-button admin-button-dark"
                    disabled={busyId === dealer._id}
                    onClick={() => void handleReview(dealer._id, 'approved')}
                    type="button"
                  >
                    <Check size={16} /> Approve
                  </button>
                  <button
                    className="admin-button admin-button-light"
                    disabled={busyId === dealer._id}
                    onClick={() => {
                      setRejectingId(dealer._id)
                      setRejectionReason('')
                    }}
                    type="button"
                  >
                    Reject
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

function InquiriesPanel() {
  const { getAdminInquiries, inquiries, pagination, retryInquiryEmail, updateInquiryStatus } = useInquiries()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [requesterType, setRequesterType] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const loadInquiries = useCallback(async () => {
    setIsLoading(true)
    setLoadError('')
    try {
      await getAdminInquiries({
        page,
        limit: 20,
        ...(status ? { status } : {}),
        ...(requesterType ? { requesterType } : {}),
      })
    } catch (error) {
      setLoadError(errorText(error))
    } finally {
      setIsLoading(false)
    }
  }, [getAdminInquiries, page, requesterType, status])

  useEffect(() => {
    let isMounted = true
    getAdminInquiries({
      page,
      limit: 20,
      ...(status ? { status } : {}),
      ...(requesterType ? { requesterType } : {}),
    })
      .then(() => {
        if (isMounted) setLoadError('')
      })
      .catch((error) => {
        if (isMounted) setLoadError(errorText(error))
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [getAdminInquiries, page, requesterType, status])

  const handleStatusChange = async (inquiryId, nextStatus) => {
    try {
      await updateInquiryStatus(inquiryId, nextStatus)
    } catch {
      // The inquiry context displays the API error.
    }
  }

  const handleRetry = async (inquiryId) => {
    try {
      await retryInquiryEmail(inquiryId)
    } catch {
      // The inquiry context displays the API error.
    }
  }

  const updateFilter = (setter, value) => {
    setter(value)
    setPage(1)
  }

  return (
    <section className="admin-section">
      <div className="admin-section-heading">
        <div>
          <h2>Product inquiries</h2>
          <p>Buyer and dealer requests, with contact details and email status.</p>
        </div>
        <button className="admin-icon-button" onClick={() => void loadInquiries()} type="button" aria-label="Refresh inquiries">
          <RotateCw size={17} />
        </button>
      </div>
      <div className="admin-filters">
        <label>
          Status
          <select onChange={(event) => updateFilter(setStatus, event.target.value)} value={status}>
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="closed">Closed</option>
          </select>
        </label>
        <label>
          Requester
          <select onChange={(event) => updateFilter(setRequesterType, event.target.value)} value={requesterType}>
            <option value="">Buyers and dealers</option>
            <option value="buyer">Buyers</option>
            <option value="dealer">Dealers</option>
          </select>
        </label>
      </div>
      {loadError ? (
        <AdminError message={loadError} onRetry={loadInquiries} />
      ) : isLoading ? (
        <AdminLoading />
      ) : inquiries.length === 0 ? (
        <AdminEmpty message="No inquiries match these filters." />
      ) : (
        <>
          <div className="admin-card-list">
            {inquiries.map((inquiry) => {
              const contact = inquiry.requestedBy || inquiry
              const emailStatus = inquiry.emailNotification?.status || 'pending'
              return (
                <article className="admin-inquiry-card" key={inquiry._id}>
                  <div className="admin-request-heading">
                    <div>
                      <span className={`admin-status ${inquiry.requesterType === 'dealer' ? 'status-dealer' : 'status-buyer'}`}>
                        {inquiry.requesterType}
                      </span>
                      <h3>{inquiry.productName}</h3>
                    </div>
                    <time dateTime={inquiry.createdAt}>
                      {new Date(inquiry.createdAt).toLocaleString()}
                    </time>
                  </div>
                  <div className="admin-inquiry-details">
                    <p><strong>{contact.fullName || inquiry.customerName}</strong>
                      {contact.businessName || inquiry.customerBusinessName
                        ? ` · ${contact.businessName || inquiry.customerBusinessName}`
                        : ''}
                    </p>
                    <div className="admin-contact-details">
                      {contact.email && <a href={`mailto:${contact.email}`}><Mail size={15} /> {contact.email}</a>}
                      {(contact.phone || inquiry.customerPhone) && (
                        <a href={`tel:${contact.phone || inquiry.customerPhone}`}>
                          {contact.phone || inquiry.customerPhone}
                        </a>
                      )}
                    </div>
                    {inquiry.variantSku && (
                      <p className="admin-inquiry-variant">
                        Variant: {inquiry.variantName || inquiry.variantSku} ({inquiry.variantSku})
                      </p>
                    )}
                    {inquiry.message && <p className="admin-inquiry-message">{inquiry.message}</p>}
                  </div>
                  <div className="admin-inquiry-actions">
                    <label>
                      Status
                      <select
                        onChange={(event) => void handleStatusChange(inquiry._id, event.target.value)}
                        value={inquiry.status}
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="closed">Closed</option>
                      </select>
                    </label>
                    <span className={`admin-status ${emailStatus === 'sent' ? 'status-active' : emailStatus === 'failed' ? 'status-error' : 'status-pending'}`}>
                      Email {emailStatus}
                    </span>
                    {emailStatus !== 'sent' && emailStatus !== 'sending' && (
                      <button
                        className="admin-button admin-button-light admin-button-small"
                        onClick={() => void handleRetry(inquiry._id)}
                        type="button"
                      >
                        <RotateCw size={14} /> Retry email
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
          <AdminPagination
            page={page}
            pages={pagination?.pages || 1}
            setPage={setPage}
          />
        </>
      )}
    </section>
  )
}

function ChangePasswordDialog({ onClose }) {
  const { changePassword } = useUser()
  const [fields, setFields] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const mismatch = fields.confirmPassword.length > 0 && fields.newPassword !== fields.confirmPassword

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (mismatch) return
    setIsSubmitting(true)
    try {
      await changePassword({
        currentPassword: fields.currentPassword,
        newPassword: fields.newPassword,
      })
      onClose()
    } catch {
      // The user context displays the API error.
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="admin-modal-backdrop">
      <section aria-labelledby="change-password-title" aria-modal="true" className="admin-modal admin-modal-narrow" role="dialog">
        <header className="admin-modal-heading">
          <div>
            <p className="eyebrow">Admin account</p>
            <h2 id="change-password-title">Change password</h2>
          </div>
          <button aria-label="Close change password" className="admin-icon-button" onClick={onClose} type="button">
            <X size={19} />
          </button>
        </header>
        <form className="admin-form" onSubmit={handleSubmit}>
          <label>
            Current password
            <input
              autoComplete="current-password"
              maxLength={72}
              onChange={(event) => setFields((current) => ({ ...current, currentPassword: event.target.value }))}
              required
              type="password"
              value={fields.currentPassword}
            />
          </label>
          <label>
            New password
            <input
              autoComplete="new-password"
              maxLength={72}
              minLength={8}
              onChange={(event) => setFields((current) => ({ ...current, newPassword: event.target.value }))}
              required
              type="password"
              value={fields.newPassword}
            />
          </label>
          <label>
            Confirm new password
            <input
              autoComplete="new-password"
              maxLength={72}
              minLength={8}
              onChange={(event) => setFields((current) => ({ ...current, confirmPassword: event.target.value }))}
              required
              type="password"
              value={fields.confirmPassword}
            />
          </label>
          {mismatch && <p className="auth-form-error" role="alert">Passwords do not match.</p>}
          <button className="admin-button admin-button-dark admin-button-full" disabled={isSubmitting || mismatch} type="submit">
            {isSubmitting ? 'Updating…' : 'Update password'}
          </button>
        </form>
      </section>
    </div>
  )
}

function AdminPagination({ page, pages, setPage }) {
  if (pages <= 1) return null
  return (
    <div className="admin-pagination">
      <button
        aria-label="Previous page"
        className="admin-icon-button"
        disabled={page <= 1}
        onClick={() => setPage((current) => Math.max(1, current - 1))}
        type="button"
      >
        <ArrowLeft size={16} />
      </button>
      <span>Page {page} of {pages}</span>
      <button
        aria-label="Next page"
        className="admin-icon-button"
        disabled={page >= pages}
        onClick={() => setPage((current) => Math.min(pages, current + 1))}
        type="button"
      >
        <ArrowRight size={16} />
      </button>
    </div>
  )
}

function AdminLoading() {
  return (
    <div className="admin-empty-state">
      <span className="loading-dot" />
      Loading…
    </div>
  )
}

function AdminEmpty({ message }) {
  return (
    <div className="admin-empty-state">
      <LayoutDashboard size={22} strokeWidth={1.4} />
      <p>{message}</p>
    </div>
  )
}

function AdminError({ message, onRetry }) {
  return (
    <div className="admin-error" role="alert">
      <CircleAlert size={18} />
      <span>{message}</span>
      <button className="admin-text-button" onClick={() => void onRetry()} type="button">
        <RotateCw size={14} /> Retry
      </button>
    </div>
  )
}

export default AdminPanel

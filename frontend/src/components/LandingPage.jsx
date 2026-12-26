import { useEffect, useState } from 'react'
import {
  Armchair,
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Lamp,
  Menu,
  Search,
  Sofa,
  X,
} from 'lucide-react'
import { useCatalog } from '../hooks/useCatalog'
import { useInquiries } from '../hooks/useInquiries'
import { useUser } from '../hooks/useUser'
import DealerLoginDialog from './DealerLoginDialog'
import ProductInquiryDialog from './ProductInquiryDialog'

const COLLECTION_ART = [
  {
    title: 'Living room',
    image:
      'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=85',
    Icon: Sofa,
  },
  {
    title: 'Rest & sleep',
    image:
      'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=85',
    Icon: BedDouble,
  },
  {
    title: 'Dining',
    image:
      'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=900&q=85',
    Icon: Armchair,
  },
  {
    title: 'Cushions',
    image:
      'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85',
    Icon: Lamp,
  },
]

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1800&q=90'

const formatPrice = (product) => {
  const prices = (product.variants || [])
    .map((variant) => variant.price ?? variant.prices?.retail)
    .filter((price) => Number.isFinite(price))

  if (prices.length === 0) return null

  const format = (price) =>
    `${product.currency === 'INR' || !product.currency ? '₹' : `${product.currency} `}${new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: 0,
    }).format(price)}`

  const minimum = Math.min(...prices)
  const maximum = Math.max(...prices)
  return minimum === maximum
    ? format(minimum)
    : `${format(minimum)} – ${format(maximum)}`
}

function LandingPage() {
  const { categories, getCategories, getProducts, products } = useCatalog()
  const { createInquiry } = useInquiries()
  const { isAuthenticated, isDealer, logout, user } = useUser()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [dealerLoginOpen, setDealerLoginOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [catalogUnavailable, setCatalogUnavailable] = useState(false)

  useEffect(() => {
    let isMounted = true

    const loadCatalog = async () => {
      const results = await Promise.allSettled([
        getCategories(),
        getProducts({ limit: 8 }),
      ])

      if (isMounted) {
        setCatalogUnavailable(results[1].status === 'rejected')
        setIsLoading(false)
      }
    }

    void loadCatalog()

    return () => {
      isMounted = false
    }
  }, [getCategories, getProducts, isDealer])

  const collectionCards = categories.length
    ? categories.slice(0, 4).map((category, index) => ({
        ...COLLECTION_ART[index % COLLECTION_ART.length],
        ...category,
        Icon: COLLECTION_ART[index % COLLECTION_ART.length].Icon,
      }))
    : COLLECTION_ART

  const searchProducts = async (event) => {
    event.preventDefault()
    const search = searchTerm.trim()
    setIsLoading(true)
    setCatalogUnavailable(false)
    setSelectedCategory('')

    try {
      await getProducts({ limit: 8, ...(search ? { search } : {}) })
      document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })
    } catch {
      setCatalogUnavailable(true)
    } finally {
      setIsLoading(false)
    }
  }

  const chooseCategory = async (category) => {
    setSelectedCategory(category._id || '')
    setIsLoading(true)
    setCatalogUnavailable(false)

    try {
      await getProducts({
        limit: 8,
        ...(category._id ? { category: category._id } : {}),
      })
      document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })
    } catch {
      setCatalogUnavailable(true)
    } finally {
      setIsLoading(false)
    }
  }

  const closeMobileMenu = () => setMobileMenuOpen(false)

  return (
    <div className={`site-shell ${isDealer ? 'dealer-site' : ''}`}>
      {isDealer && (
        <div className="dealer-bar">
          <span>Approved dealer account</span>
          <span>
            {user?.businessName || user?.fullName || 'Trade customer'} · dealer pricing active
          </span>
        </div>
      )}
      <header className="site-header">
        <a aria-label="HariVitthal Industries home" className="wordmark" href="#home">
          <span aria-hidden="true" className="wordmark-mark">H</span>
          <span className="wordmark-text">
            <strong>HARIVITTHAL</strong>
            <small>INDUSTRIES I Pvt. Ltd.</small>
          </span>
        </a>

        <nav
          aria-label="Main navigation"
          className={`main-nav ${mobileMenuOpen ? 'main-nav-open' : ''}`}
        >
          <a href="#collections" onClick={closeMobileMenu}>
            {isDealer ? 'Trade collections' : 'Collections'}
          </a>
          <a href="#products" onClick={closeMobileMenu}>
            {isDealer ? 'Dealer pricing' : 'Products'}
          </a>
        </nav>

        <div className="header-actions">
          <button
            aria-expanded={searchOpen}
            aria-label={searchOpen ? 'Close search' : 'Search products'}
            className="icon-button search-toggle"
            onClick={() => setSearchOpen((open) => !open)}
            type="button"
          >
            <Search aria-hidden="true" size={19} strokeWidth={1.7} />
          </button>
          {isAuthenticated ? (
            <button className="header-cta" onClick={logout} type="button">
              Sign out
            </button>
          ) : (
            <button
              className="header-cta dealer-login-button"
              onClick={() => setDealerLoginOpen(true)}
              type="button"
            >
              Dealer login <ArrowUpRight aria-hidden="true" size={15} />
            </button>
          )}
          <button
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="icon-button mobile-menu-toggle"
            onClick={() => setMobileMenuOpen((open) => !open)}
            type="button"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {searchOpen && (
          <form className="site-search" onSubmit={searchProducts} role="search">
            <Search aria-hidden="true" size={18} />
            <input
              aria-label="Search furniture"
              autoFocus
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search products"
              value={searchTerm}
            />
            <button className="search-submit" type="submit">
              Search <ArrowRight aria-hidden="true" size={16} />
            </button>
          </form>
        )}
      </header>

      <main>
        <section className="hero-section page-wrap" id="home">
          <div className="hero-copy">
            <p className="eyebrow">
              {isDealer ? 'Trade collection · furniture & comfort' : 'Furniture, mattresses & cushions'}
            </p>
            <h1>
              {isDealer ? 'Your trade' : 'Comfort for'}
              <br />
              <em>{isDealer ? 'collection.' : 'living well.'}</em>
            </h1>
            <p className="hero-description">
              {isDealer
                ? 'Browse your dealer-priced range and send product enquiries directly to our team.'
                : 'Furniture and comfort for every room in your home.'}
            </p>
            <a className="button button-dark" href="#collections">
              {isDealer ? 'Browse trade collection' : 'Explore collections'}
              <ArrowUpRight aria-hidden="true" size={17} />
            </a>
          </div>

          <div className="hero-art">
            <img
              alt="Light-filled living room with natural wood and comfortable seating"
              className="hero-photo"
              fetchPriority="high"
              src={HERO_IMAGE}
            />
            <a className="hero-caption" href="#collections">
              <span>{isDealer ? 'Trade pricing across the collection' : 'Furniture for the everyday'}</span>
              <ArrowUpRight aria-hidden="true" size={20} />
            </a>
          </div>
        </section>

        <section className="collections-section section-space" id="collections">
          <div className="page-wrap">
            <div className="section-heading">
              <p className="eyebrow">{isDealer ? 'Explore trade categories' : 'Shop by category'}</p>
              <h2>{isDealer ? 'Browse the range.' : 'Find your room.'}</h2>
            </div>

            <div className="collection-grid">
              {collectionCards.map((category) => {
                const Icon = category.Icon
                return (
                  <button
                    className="collection-card"
                    key={category._id || category.slug || category.title}
                    onClick={() => chooseCategory(category)}
                    type="button"
                  >
                    <img alt="" loading="lazy" src={category.image} />
                    <span className="collection-overlay" />
                    <span className="collection-icon">
                      <Icon aria-hidden="true" size={19} strokeWidth={1.5} />
                    </span>
                    <span className="collection-copy">
                      <strong>{category.name || category.title}</strong>
                    </span>
                    <span aria-hidden="true" className="collection-arrow">
                      <ArrowUpRight size={19} />
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        <section className="products-section section-space" id="products">
          <div className="page-wrap">
            <div className="section-heading">
              <p className="eyebrow">{isDealer ? 'Your dealer pricing' : 'Our collection'}</p>
              <h2>{isDealer ? 'Trade collection.' : 'Pieces for home.'}</h2>
            </div>

            {categories.length > 0 && (
              <div aria-label="Filter products by category" className="category-filters">
                <button
                  aria-pressed={!selectedCategory}
                  className={!selectedCategory ? 'filter-active' : ''}
                  onClick={() => chooseCategory({})}
                  type="button"
                >
                  All
                </button>
                {categories.slice(0, 5).map((category) => (
                  <button
                    aria-pressed={selectedCategory === category._id}
                    className={selectedCategory === category._id ? 'filter-active' : ''}
                    key={category._id}
                    onClick={() => chooseCategory(category)}
                    type="button"
                  >
                    {category.name}
                  </button>
                ))}
              </div>
            )}

            {isLoading ? (
              <div aria-label="Loading products" className="product-state">
                <span className="loading-dot" />
                Loading products…
              </div>
            ) : catalogUnavailable ? (
              <div className="product-state product-state-error" role="status">
                <p>Products are unavailable right now.</p>
                <button
                  className="text-link"
                  onClick={() => chooseCategory({})}
                  type="button"
                >
                  Try again <ArrowRight aria-hidden="true" size={16} />
                </button>
              </div>
            ) : products.length > 0 ? (
              <div className="product-grid">
                {products.slice(0, 8).map((product, index) => (
                  <article className="product-card" key={product._id}>
                    <button
                      aria-label={`Request details about ${product.name}`}
                      className="product-image-button"
                      onClick={() => setSelectedProduct(product)}
                      type="button"
                    >
                      <img
                        alt={product.images?.[0]?.alt || product.name}
                        loading="lazy"
                        src={
                          product.images?.[0]?.url ||
                          COLLECTION_ART[index % COLLECTION_ART.length].image
                        }
                      />
                      <span className="product-quick-link">
                        <ArrowUpRight aria-hidden="true" size={18} />
                      </span>
                    </button>
                    <div className="product-meta">
                      <div>
                        <p>{product.category?.name}</p>
                        <h3>{product.name}</h3>
                      </div>
                      <span className="product-price-wrap">
                        {isDealer && <span className="dealer-price-label">Dealer price</span>}
                        <span className="product-price">{formatPrice(product)}</span>
                      </span>
                    </div>
                    <button
                      className="product-request-link"
                      onClick={() => setSelectedProduct(product)}
                      type="button"
                    >
                      Request details <ArrowUpRight aria-hidden="true" size={15} />
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-collection">
                <h3>No products to show yet.</h3>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="page-wrap footer-inner">
          <a aria-label="HariVitthal Industries home" className="wordmark" href="#home">
            <span aria-hidden="true" className="wordmark-mark">H</span>
            <span className="wordmark-text">
              <strong>HARIVITTHAL</strong>
              <small>INDUSTRIES</small>
            </span>
          </a>
          <span>© {new Date().getFullYear()} HariVitthal Industries I Pvt. Ltd.</span>
        </div>
      </footer>

      {dealerLoginOpen && (
        <DealerLoginDialog onClose={() => setDealerLoginOpen(false)} />
      )}
      {selectedProduct && (
        <ProductInquiryDialog
          isDealer={isDealer}
          onClose={() => setSelectedProduct(null)}
          onSubmit={createInquiry}
          product={selectedProduct}
        />
      )}
    </div>
  )
}

export default LandingPage

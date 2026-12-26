import { useState } from 'react'
import { ArrowUpRight, X } from 'lucide-react'

function ProductInquiryDialog({ product, isDealer, onClose, onSubmit }) {
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    message: '',
    variantSku: product.variants?.[0]?.sku || '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)

    const details = {
      message: form.message.trim(),
      variantSku: form.variantSku || undefined,
    }

    if (!isDealer) {
      details.customerName = form.customerName.trim()
      details.customerEmail = form.customerEmail.trim()
      details.customerPhone = form.customerPhone.trim()
    }

    try {
      await onSubmit(product._id, details)
      onClose()
    } catch {
      // The request helper shows the API error; keep the form open for a retry.
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-labelledby="inquiry-title"
        aria-modal="true"
        className="inquiry-dialog"
        role="dialog"
      >
        <button
          aria-label="Close inquiry form"
          className="icon-button dialog-close"
          onClick={onClose}
          type="button"
        >
          <X size={19} strokeWidth={1.7} />
        </button>

        <p className="eyebrow">A note about a piece</p>
        <h2 id="inquiry-title">Let’s talk details.</h2>
        <p className="dialog-product-name">{product.name}</p>

        <form className="inquiry-form" onSubmit={handleSubmit}>
          {product.variants?.length > 1 && (
            <label>
              Choose a style
              <select
                name="variantSku"
                onChange={updateField}
                value={form.variantSku}
              >
                {product.variants.map((variant) => (
                  <option key={variant.sku} value={variant.sku}>
                    {variant.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {isDealer ? (
            <p className="dealer-note">
              We’ll use the contact details on your approved dealer account.
            </p>
          ) : (
            <>
              <label>
                Your name
                <input
                  autoComplete="name"
                  maxLength={120}
                  name="customerName"
                  onChange={updateField}
                  required
                  value={form.customerName}
                />
              </label>
              <div className="form-row">
                <label>
                  Email address
                  <input
                    autoComplete="email"
                    maxLength={254}
                    name="customerEmail"
                    onChange={updateField}
                    required
                    type="email"
                    value={form.customerEmail}
                  />
                </label>
                <label>
                  Mobile number
                  <input
                    autoComplete="tel"
                    maxLength={32}
                    name="customerPhone"
                    onChange={updateField}
                    required
                    type="tel"
                    value={form.customerPhone}
                  />
                </label>
              </div>
            </>
          )}

          <label>
            What would you like to know? <span>(optional)</span>
            <textarea
              maxLength={2000}
              name="message"
              onChange={updateField}
              placeholder="Ask about materials, dimensions, availability..."
              rows={3}
              value={form.message}
            />
          </label>

          <button
            className="button button-dark inquiry-submit"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? 'Sending request…' : 'Request details'}
            {!isSubmitting && <ArrowUpRight size={17} />}
          </button>
        </form>
        <p className="dialog-privacy">
          Your details are shared with our team so we can get back to you.
        </p>
      </section>
    </div>
  )
}

export default ProductInquiryDialog

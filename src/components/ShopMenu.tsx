import { useEffect, useState } from 'react'
import styles from './ShopMenu.module.css'

interface ShopProduct {
  id: string
  name: string
  description: string
  imageUrl: string | null
  twitchPrice: number
  active: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isShopProduct(value: unknown): value is ShopProduct {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.description === 'string' &&
    (typeof value.imageUrl === 'string' || value.imageUrl === null) &&
    typeof value.twitchPrice === 'number' &&
    Number.isSafeInteger(value.twitchPrice) &&
    value.twitchPrice >= 0 &&
    typeof value.active === 'boolean'
  )
}

function isShopResponse(value: unknown): value is { products: ShopProduct[] } {
  return (
    isRecord(value) &&
    Array.isArray(value.products) &&
    value.products.every(isShopProduct)
  )
}

export function ShopMenu() {
  const [products, setProducts] = useState<ShopProduct[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadShop() {
      try {
        const response = await fetch('https://najtik.stream/api/shop', {
          signal: controller.signal,
        })
        if (!response.ok) {
          throw new Error(`Could not load the shop (HTTP ${response.status}).`)
        }

        let payload: unknown
        try {
          payload = await response.json()
        } catch {
          throw new Error('The shop returned an invalid response.')
        }
        if (!isShopResponse(payload)) {
          throw new Error('The shop returned an invalid response.')
        }

        setProducts(payload.products.filter((product) => product.active))
      } catch (loadError) {
        if (controller.signal.aborted) return
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Could not load the shop.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadShop()
    return () => controller.abort()
  }, [])

  return (
    <section className={styles.shop} aria-label="Shop">
      <h3 className={styles.heading}>Shop</h3>
      {isLoading && <p className={styles.message}>Loading shop…</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!isLoading && !error && products.length === 0 && (
        <p className={styles.message}>No products are available.</p>
      )}
      {!error && products.length > 0 && (
        <div className={styles.products}>
          {products.map((product) => (
            <article className={styles.product} key={product.id}>
              {product.imageUrl && (
                <img
                  className={styles.image}
                  src={product.imageUrl}
                  alt=""
                  loading="lazy"
                />
              )}
              <strong className={styles.name}>{product.name}</strong>
              {product.description && (
                <p className={styles.description}>{product.description}</p>
              )}
              <p className={styles.prices}>
                Twitch points: {product.twitchPrice.toLocaleString()}
              </p>
              <button
                className={styles.buyButton}
                type="button"
                disabled
                aria-label={`Buy ${product.name} (not available yet)`}
                title="Purchases are not available yet"
              >
                BUY
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

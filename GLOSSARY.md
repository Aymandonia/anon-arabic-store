# Glossary

Canonical domain vocabulary for the Anon Arabic Storefront & Admin Platform.

## Product

A sellable item displayed in the store catalog. Every `Product` belongs to a `Category`, carries a current `priceIqd` (and optional `oldPriceIqd` for discount display), a `stock` count, an `imageUrl`, and optional merchandising flags (`isFeatured`, `isNewArrival`, `isDealOfTheDay`).

## Category

A top-level Arabic shopping grouping (such as ملابس، أحذية، ساعات، إكسسوارات، إلكترونيات، عطور) used to organize products in navigation, sidebars, and storefront filters.

## MoneyIQD

An integer amount denominated in Iraqi Dinars (`د.ع`). Fractional fils are not used; all prices and order totals are non-negative integers.

## Order

A customer purchase request submitted with Cash on Delivery (`الدفع عند الاستلام`). An `Order` captures manually entered customer delivery details (`customerName`, `customerPhone`, `customerAddress`, optional `notes`), an `OrderNumber`, a snapshot of `OrderItem` lines with unit prices at purchase time, a computed `totalIqd`, and an `OrderStatus`.

## OrderItem

A single line inside an `Order`, recording `productId`, `productTitle`, `quantity`, and the `unitPriceIqd` frozen at the moment the order was placed.

## OrderStatus

The fulfillment lifecycle state of an `Order`:
- `pending`: قيد الانتظار (newly received, awaiting review)
- `confirmed`: تم التأكيد (accepted and being prepared)
- `shipping`: قيد التوصيل (out with courier)
- `delivered`: تم التسليم (handed to customer and cash collected)
- `cancelled`: ملغي (cancelled by store admin)

## MediaAsset

An uploaded product image stored persistently so uploaded product photos survive container restarts without external object-storage dependencies.

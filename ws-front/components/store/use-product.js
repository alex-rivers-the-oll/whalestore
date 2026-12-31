import { create } from 'zustand'
import { trackAddToCart } from '@/components/helpers/metrika'

// ✅ YANGI: Variant bilan total summani hisoblash
const calculateTotalSum = (selectedProducts) => {
  return selectedProducts.reduce((total, item) => {
    // console.log("use", item.selectedSimtype?.price ?? item.selectedVariant?.price ?? 0, item?.count)
    // Agar tanlangan simType bo'lsa uning narxi, aks holda variant narxi
    const price = item.selectedSimtype?.price ?? item.selectedVariant?.price ?? 0
    return total + price * (item.count ?? 0)
  }, 0)
}


const calculateTotalCount = (selectedProducts) => {
  return selectedProducts.reduce((acc, curr) => acc + curr.count, 0)
}

export const useProductStore = create((set, get) => {
  const getInitialProducts = () => {
    if (typeof window !== 'undefined') {
      try {
        return JSON.parse(localStorage.getItem('selectedProducts') || '[]')
      } catch (e) {
        return []
      }
    }
    return []
  }

  const initialProducts = getInitialProducts()

  return {
    selectedProducts: initialProducts,
    totalCount: calculateTotalCount(initialProducts),
    totalSum: calculateTotalSum(initialProducts),

    // ✅ YANGI: Variant bilan product qo'shish (asosiy funksiya)
    // addProduct: (product, variant = null) => {
    //   const currentProducts = get().selectedProducts

    //   // Agar variant berilmasa, birinchi variantni tanlaymiz
    //   const selectedVariant = variant || product.variants?.[0]

    //   // Product + variant kombinatsiyasini tekshirish
    //   const productIndex = currentProducts.findIndex(p => 
    //     p.product.id === product.id && 
    //     p.selectedVariant?.memoryId === selectedVariant?.memoryId
    //   )

    //   let updatedProducts

    //   if (productIndex !== -1) {
    //     updatedProducts = [...currentProducts]
    //     updatedProducts[productIndex].count += 1
    //   } else {
    //     updatedProducts = [...currentProducts, { 
    //       product, 
    //       count: 1,
    //       selectedVariant // Tanlangan variantni saqlaymiz
    //     }]
    //   }

    //   const newTotalCount = calculateTotalCount(updatedProducts)
    //   const newTotalSum = calculateTotalSum(updatedProducts)

    //   set({ selectedProducts: updatedProducts, totalCount: newTotalCount, totalSum: newTotalSum })
    //   if (typeof window !== 'undefined') {
    //     localStorage.setItem('selectedProducts', JSON.stringify(updatedProducts))
    //   }
    // },
    addProduct: (product, variant = null, color = null, simtype = null) => {
      const currentProducts = get().selectedProducts

      const selectedVariant = variant || product.variants?.[0]
      const selectedColor = color || selectedVariant?.color || null
      const selectedSimtype = simtype || selectedVariant?.simTypes[0] || null

      // const productIndex = currentProducts.findIndex((p) => {
      //   return p.product.id === product.id &&
      //     p.selectedVariant?.memoryId === selectedVariant?.memoryId &&
      //     p.selectedColor?.id === selectedColor?.id &&
      //     p.selectedSimtype?.id === selectedSimtype?.id
      // })

      let productIndex;

      if (product.category?.id == 6) {
        // ✅ SMARTWATCH: FAQQAT DIAGONAL bo'yicha identifikatsiya
        productIndex = currentProducts.findIndex((p) => {
          return p.product.id === product.id &&
            p.selectedColor?.id === selectedColor?.id &&
            p.selectedVariant?.diagonal === selectedVariant?.diagonal
          // Size ni CHIQARIB TASHLADIK - faqat diyagonal bo'yicha
        })
      } else {
        // Boshqa productlar uchun
        productIndex = currentProducts.findIndex((p) => {
          return p.product.id === product.id &&
            p.selectedVariant?.memoryId === selectedVariant?.memoryId &&
            p.selectedColor?.id === selectedColor?.id &&
            p.selectedSimtype?.id === selectedSimtype?.id
        })
      }


      let updatedProducts

      if (productIndex !== -1) {
        // the line already in the cart takes the product as it is now: its price may have changed since it was added
        updatedProducts = [...currentProducts]
        const old = updatedProducts[productIndex]
        updatedProducts[productIndex] = { ...old, product, selectedVariant, selectedSimtype, count: (old.count || 0) + 1 }
      } else {
        updatedProducts = [...currentProducts, {
          product,
          count: 1,
          selectedVariant,
          selectedColor,// ✅ Rangni saqlaymiz
          selectedSimtype
        }]
      }

      const newTotalCount = calculateTotalCount(updatedProducts)
      const newTotalSum = calculateTotalSum(updatedProducts)

      set({ selectedProducts: updatedProducts, totalCount: newTotalCount, totalSum: newTotalSum })
      if (typeof window !== 'undefined') {
        localStorage.setItem('selectedProducts', JSON.stringify(updatedProducts))
      }
      trackAddToCart(product, selectedVariant, selectedColor, selectedSimtype) // Metrika: add_to_cart + e-commerce
    },


    // ✅ YANGI: Variant bilan productni olib tashlash
    removeProduct: (productId, variantId = null, simTypeId = null, colorId = null) => {
      const currentProducts = get().selectedProducts;

      const pid = String(productId);
      const vid = variantId != null ? String(variantId) : null;
      const sid = simTypeId != null ? String(simTypeId) : null;
      const cid = colorId != null ? String(colorId) : null;

      const productIndex = currentProducts.findIndex((p) => {
        if (String(p.product?.id) !== pid) return false;

        const catId = p.product?.category?.id;

        // ✅ SMARTWATCH (id = 6): faqat variantId bilan
        if (catId == 6) {
          if (!vid) return false;
          return String(p.selectedVariant?.id) === vid;
        }

        // ✅ SMARTPHONE / TABLET (id = 1 yoki 2): variantId + simTypeId + colorId
        if (catId == 1 || catId == 2) {
          const storedVariantId = p.selectedVariant?.id ?? p.selectedVariant?.memoryId;
          const storedSimTypeId =
            p.selectedSimtype?.simTypeId ?? p.selectedSimtype?.simType?.id ?? null;
          const storedColorId = p.selectedColor?.id ?? null;

          const colorMatch = cid ? String(storedColorId) === cid : true;

          // 1) vid + sid bo'lsa — ikkalasi bilan + color
          if (vid && sid) {
            return String(storedVariantId) === vid && String(storedSimTypeId) === sid && colorMatch;
          }

          // 2) faqat vid bo'lsa — variant bo'yicha (simType yo'q variantlar uchun) + color
          if (vid && !sid) {
            return String(storedVariantId) === vid && colorMatch;
          }

          // 3) vid ham yo'q bo'lsa — productId bo'yicha + color
          return colorMatch;
        }


        // ✅ Qolgan kategoriyalar (aksessuar va boshqalar)
        // Agar variant bo'lsa variantId bilan, bo'lmasa faqat productId bilan
        if (vid) {
          return String(p.selectedVariant?.id) === vid;
        }

        return true;
      });

      // console.log("REMOVE DEBUG", { pid, vid, sid, productIndex, current: currentProducts });

      if (productIndex !== -1) {
        const updatedProducts = [...currentProducts];

        if (updatedProducts[productIndex].count > 1) {
          updatedProducts[productIndex].count -= 1;
        } else {
          updatedProducts.splice(productIndex, 1);
        }

        const newTotalCount = calculateTotalCount(updatedProducts);
        const newTotalSum = calculateTotalSum(updatedProducts);

        set({ selectedProducts: updatedProducts, totalCount: newTotalCount, totalSum: newTotalSum });

        if (typeof window !== "undefined") {
          localStorage.setItem("selectedProducts", JSON.stringify(updatedProducts));
        }
      }
    },



    findProductInCart: (productId, variantMemoryId = null, simTypeId = null, variantDiagonal = null, colorId = null) => {
      const { selectedProducts } = get()

      return selectedProducts.find(p => {
        if (p.product.id !== productId) return false;

        const isSmartwatch = p.product.category?.id == 6;

        if (isSmartwatch) {
          // ✅ SMARTWATCH: FAQQAT DIAGONAL
          return p.selectedVariant?.diagonal === variantDiagonal
        } else {
          // Boshqa: memory + simType + color bo'yicha
          const memoryMatch = variantMemoryId ?
            p.selectedVariant?.memoryId === variantMemoryId : true;
          const simTypeMatch = simTypeId ?
            p.selectedSimtype?.simType?.id === simTypeId || p.selectedSimtype?.simTypeId === simTypeId : true;
          const colorMatch = colorId ?
            p.selectedColor?.id === colorId : true;
          return memoryMatch && simTypeMatch && colorMatch;
        }
      })
    },

    // ✅ YANGI: Variant bilan count ni o'zgartirish
    addProductByCount: (product, count, variant = null) => {
      const currentProducts = get().selectedProducts
      const selectedVariant = variant || product.variants?.[0]

      const productIndex = currentProducts.findIndex(p =>
        p.product.id === product.id &&
        p.selectedVariant?.memoryId === selectedVariant?.memoryId
      )

      let updatedProducts

      if (productIndex !== -1) {
        updatedProducts = [...currentProducts]
        updatedProducts[productIndex] = { ...updatedProducts[productIndex], product, selectedVariant, count }
      } else {
        updatedProducts = [...currentProducts, {
          product,
          count,
          selectedVariant
        }]
      }

      const newTotalCount = calculateTotalCount(updatedProducts)
      const newTotalSum = calculateTotalSum(updatedProducts)

      set({ selectedProducts: updatedProducts, totalCount: newTotalCount, totalSum: newTotalSum })
      if (typeof window !== 'undefined') {
        localStorage.setItem('selectedProducts', JSON.stringify(updatedProducts))
      }
    },

    // ✅ YANGI: Variant bilan productni butunlay olib tashlash
    // clearProduct: (
    //   productId,
    //   variantMemoryId,
    //   simTypeId = null
    // ) => {
    //   const currentProducts = get().selectedProducts

    //   const updatedProducts = currentProducts.filter(productItem => {
    //     const isSameProduct = productItem.product.id === productId

    //     const isSameVariant = variantMemoryId !== null
    //       ? productItem.selectedVariant?.memoryId === variantMemoryId
    //       : true

    //     const isSameSimType = simTypeId !== null
    //       ? productItem.selectedSimtype?.simTypeId === simTypeId
    //       : true

    //     // Agar hammasi mos bo'lsa, element o'chadi
    //     return !(isSameProduct && isSameVariant && isSameSimType)
    //   })

    //   // totalCount va totalSum yangilash
    //   const newTotalCount = calculateTotalCount(updatedProducts)
    //   const newTotalSum = calculateTotalSum(updatedProducts)

    //   // Zustand state va localStorage yangilash
    //   set({ selectedProducts: updatedProducts, totalCount: newTotalCount, totalSum: newTotalSum })
    //   if (typeof window !== 'undefined') {
    //     localStorage.setItem('selectedProducts', JSON.stringify(updatedProducts))
    //   }

    //   console.log('Removed:', { productId, variantMemoryId, simTypeId })
    //   console.log('Updated Products:', updatedProducts)
    // }

    // ✅ Productni butunlay olib tashlash - smartwatchlar uchun
    clearProduct: (productId, variantMemoryId, simTypeId = null, variantDiagonal = null) => {
      const currentProducts = get().selectedProducts

      const updatedProducts = currentProducts.filter(productItem => {
        if (productItem.product.id !== productId) return true;

        const isSmartwatch = productItem.product.category?.id == 6;

        if (isSmartwatch) {
          // Smartwatch: diagonal tekshirish
          return productItem.selectedVariant?.diagonal !== variantDiagonal
        } else {
          // Boshqa: memory + simType tekshirish
          const isSameVariant = variantMemoryId !== null
            ? productItem.selectedVariant?.memoryId === variantMemoryId
            : true
          const isSameSimType = simTypeId !== null
            ? productItem.selectedSimtype?.simTypeId === simTypeId
            : true
          return !(isSameVariant && isSameSimType)
        }
      })

      const newTotalCount = calculateTotalCount(updatedProducts)
      const newTotalSum = calculateTotalSum(updatedProducts)

      set({ selectedProducts: updatedProducts, totalCount: newTotalCount, totalSum: newTotalSum })
      if (typeof window !== 'undefined') {
        localStorage.setItem('selectedProducts', JSON.stringify(updatedProducts))
      }
    }

    ,

    // Cart page (v2.html): change quantity / remove a cart line by its position
    incLine: (index) => {
      const lines = get().selectedProducts.map((l, i) => (i === index ? { ...l, count: l.count + 1 } : l))
      set({ selectedProducts: lines, totalCount: calculateTotalCount(lines), totalSum: calculateTotalSum(lines) })
      if (typeof window !== 'undefined') localStorage.setItem('selectedProducts', JSON.stringify(lines))
    },

    decLine: (index) => {
      // count 1 bo'lsa minus bosilganda qator savatdan o'chiriladi
      const lines = get().selectedProducts
        .map((l, i) => (i === index ? { ...l, count: l.count - 1 } : l))
        .filter(l => l.count > 0)
      set({ selectedProducts: lines, totalCount: calculateTotalCount(lines), totalSum: calculateTotalSum(lines) })
      if (typeof window !== 'undefined') localStorage.setItem('selectedProducts', JSON.stringify(lines))
    },

    removeLine: (index) => {
      const lines = get().selectedProducts.filter((_, i) => i !== index)
      set({ selectedProducts: lines, totalCount: calculateTotalCount(lines), totalSum: calculateTotalSum(lines) })
      if (typeof window !== 'undefined') localStorage.setItem('selectedProducts', JSON.stringify(lines))
    },

    // re-priced lines (checkout refreshes stale prices before the order)
    replaceLines: (lines) => {
      set({ selectedProducts: lines, totalCount: calculateTotalCount(lines), totalSum: calculateTotalSum(lines) })
      if (typeof window !== 'undefined') localStorage.setItem('selectedProducts', JSON.stringify(lines))
    },

    clearAll: () => {
      set({ selectedProducts: [], totalCount: 0, totalSum: 0 })
      if (typeof window !== 'undefined') {
        localStorage.removeItem('selectedProducts')
      }
    },

    // ✅ YANGI: Product va variant kombinatsiyasini topish
    // findProductInCart: (productId, variantMemoryId) => {
    //   const { selectedProducts } = get()
    //   return selectedProducts.find(p =>
    //     p.product.id === productId &&
    //     p.selectedVariant?.memoryId === variantMemoryId
    //   )
    // },

    // ✅ YANGI: Product narxini olish
    getProductPrice: (product, variant = null) => {
      const selectedVariant = variant || product.variants?.[0]
      return selectedVariant?.price ?? product.price ?? 0
    }
  }
})
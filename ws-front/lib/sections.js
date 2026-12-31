import { ASUB } from './accessories-data.js'

// «Разделы и подгруппы» from the admin (ws-b /sections/public): names, order, visibility and tabs of the catalog sections.
// The site keeps working on the built-in names while the API is not reachable.

// order the shop used before the admin could set it — kept as the tie-breaker until the owner drags a section
export const CAT_ORDER = { smartfony: 0, naushniki: 1, noutbuki: 2, planshety: 3, 'smart-chasy': 4, dyson: 5, aksessuary: 6 }

export const sortCategories = (cats = []) =>
  [...cats].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (CAT_ORDER[a.slug] ?? 9) - (CAT_ORDER[b.slug] ?? 9) || (a.id ?? 0) - (b.id ?? 0))

// sections the owner has not hidden, in the owner's order
export const visibleCategories = (cats = []) => sortCategories(cats.filter(c => !c.hidden))

const words = (k) => String(k || '').split(/[,;\n]/).map(w => w.trim().toLowerCase()).filter(Boolean)

// a product belongs to a tab by its subgroup id; a product without one is matched by the tab's auto-pick words
export const inSubgroup = (p, sub, subs = []) => {
  if (!sub) return true
  if (p.subgroupId) return p.subgroupId === sub.id
  // a ready-made accessory (trackers, styluses…) has a type, not a subgroup: it goes to the tab with that name
  if (p._static && p._sub) {
    const byName = subs.find(s => String(s.name || '').trim().toLowerCase() === (ASUB[p._sub] || '').toLowerCase())
    if (byName) return byName.id === sub.id
  }
  const first = subs.find(s => words(s.keywords).some(w => String(p.title || '').toLowerCase().includes(w)))
  return first?.id === sub.id
}

// public tree: [{ id, name, slug, allLabel, subgroups: [{ id, name, slug, keywords }] }]
export const sectionBySlug = (tree = [], slug) => tree.find(c => c.slug === slug && !c.hidden) || null

// sections shown on the site (the public tree also carries the hidden ones, flagged)
export const shownSections = (tree = []) => tree.filter(c => !c.hidden)

// where a section lives on the site (accessories have their own page)
export const catHref = (slug) => (slug === 'aksessuary' ? '/accessories' : `/catalog/${slug}`)

// menu helpers over the public tree: name from the admin (fallback until it arrives), and whether the owner hid the section
export const sectionName = (tree, slug, fallback) => (tree || []).find(c => c.slug === slug)?.name || fallback
export const sectionHidden = (tree, slug) => !!(tree || []).find(c => c.slug === slug)?.hidden

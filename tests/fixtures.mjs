const image = (name) => ({ src: `/img/${name}.jpg`, width: 800, height: 1000 });

export function media(id, type = 'image') {
  return { id, media_type: type, alt: '', preview_image: image(id) };
}

export function variant(id, options, extra = {}) {
  return { id, title: options.join(' / '), options, available: true, price: id * 1000, compare_at_price: null, ...extra };
}

/** Product whose option names are `Color` and `Size`, as many as the variants use. */
export function product(variants = [variant(1, ['Default Title'])], extra = {}) {
  const [current] = variants;
  const isDefault = current.title === 'Default Title';
  const names = ['Color', 'Size'].slice(0, isDefault ? 0 : current.options.length);
  const prices = variants.map((v) => v.price);
  return {
    id: 9,
    title: 'Linen shirt',
    url: '/products/shirt',
    available: variants.some((v) => v.available),
    has_only_default_variant: isDefault,
    price: Math.min(...prices),
    price_varies: new Set(prices).size > 1,
    featured_image: image('main'),
    featured_media: media('main'),
    media: [media('main'), media('back')],
    variants,
    variants_count: variants.length,
    selected_or_first_available_variant: current,
    options_with_values: names.map((name, i) => ({
      name,
      position: i + 1,
      selected_value: current.options[i],
      values: [...new Set(variants.map((v) => v.options[i]))],
    })),
    ...extra,
  };
}

/** One variant's price on a selling plan. `plan` is `{ id, name }`. */
export const allocation = (plan, price, extra = {}) => ({
  selling_plan: plan,
  price,
  compare_at_price: null,
  per_delivery_price: price,
  checkout_charge_amount: price,
  price_adjustments: [{ position: 1, price }],
  ...extra,
});

export const links = (...titles) => ({ links: titles.map((title) => ({ title, url: `/${title}`, links: [] })) });

const list = (label, ...values) => ({
  type: 'list',
  label,
  active_values: [],
  values: values.map((value) => ({ label: value, value, param_name: `filter.${label}`, count: 3, active: false })),
});
export const filters = [
  list('Availability', 'In stock', 'Sold out'),
  { type: 'price_range', label: 'Price', active_values: [], min_value: { param_name: 'filter.v.price.gte' }, max_value: { param_name: 'filter.v.price.lte' } },
  list('Color', 'Red', 'Blue'),
  list('Size', 'S', 'M'),
  list('Material', 'Linen', 'Wool'),
  list('Fit', 'Slim', 'Loose'),
  list('Season', 'Summer', 'Winter'),
  list('Brand', 'A', 'B'),
];

export const collection = (extra = {}) => ({
  title: 'Shirts',
  url: '/collections/shirts',
  products: Array.from({ length: 8 }, () => product()),
  products_count: 8,
  filters,
  sort_options: [{ value: 'manual', name: 'Featured' }, { value: 'price-ascending', name: 'Price, low to high' }],
  default_sort_by: 'manual',
  ...extra,
});

export const line = (key, extra = {}) => ({
  key,
  quantity: 1,
  url: '/products/shirt',
  title: 'Linen shirt',
  product_title: 'Linen shirt',
  product: { title: 'Linen shirt' },
  variant: { title: 'Default Title' },
  image: 'https://shop.test/img/main.jpg',
  original_line_price: 1000,
  final_line_price: 1000,
  properties: null,
  line_level_discount_allocations: [],
  ...extra,
});

export const cart = (...items) => ({
  items,
  item_count: items.length,
  total_price: items.reduce((sum, item) => sum + item.final_line_price, 0),
  note: '',
  cart_level_discount_applications: [],
});

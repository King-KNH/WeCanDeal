import type { Category, CategoryId } from '../domain/types'

export const CATEGORIES: Category[] = [
  { id: 'phones', fr: 'Téléphones et accessoires', en: 'Phones and accessories', photos: 5, needsImei: true, needsInvoice: true,
    fields: [{ key: 'brand', fr: 'Marque', en: 'Brand' }, { key: 'model', fr: 'Modèle', en: 'Model' }, { key: 'storage', fr: 'Capacité', en: 'Storage' }] },
  { id: 'electronics', fr: 'Ordinateurs, TV et électronique', en: 'Computers, TV and electronics', photos: 5, needsInvoice: false,
    fields: [{ key: 'brand', fr: 'Marque', en: 'Brand' }, { key: 'model', fr: 'Modèle', en: 'Model' }, { key: 'serial', fr: 'Numéro de série', en: 'Serial number' }] },
  { id: 'appliances', fr: 'Électroménager et cuisine', en: 'Appliances and kitchen', photos: 5,
    fields: [{ key: 'brand', fr: 'Marque', en: 'Brand' }, { key: 'power', fr: 'Puissance', en: 'Power' }, { key: 'age', fr: 'Âge', en: 'Age' }] },
  { id: 'furniture', fr: 'Meubles et décoration', en: 'Furniture and decor', photos: 5,
    fields: [{ key: 'size', fr: 'Dimensions', en: 'Dimensions' }, { key: 'material', fr: 'Matériau', en: 'Material' }] },
  { id: 'clothing', fr: 'Vêtements et chaussures', en: 'Clothing and shoes', photos: 5,
    fields: [{ key: 'size', fr: 'Taille', en: 'Size' }, { key: 'brand', fr: 'Marque', en: 'Brand' }, { key: 'gender', fr: 'Genre', en: 'Gender' }] },
  { id: 'accessories', fr: 'Sacs, montres et bijoux', en: 'Bags, watches and jewelry', photos: 5,
    fields: [{ key: 'brand', fr: 'Marque', en: 'Brand' }, { key: 'material', fr: 'Matière', en: 'Material' }] },
  { id: 'vehicles', fr: 'Véhicules (voitures, motos, vélos)', en: 'Vehicles (cars, motorbikes, bikes)', photos: 5, needsPapers: true,
    fields: [{ key: 'brand', fr: 'Marque', en: 'Brand' }, { key: 'year', fr: 'Année', en: 'Year' }, { key: 'km', fr: 'Kilométrage', en: 'Mileage' }] },
  { id: 'parts', fr: 'Pièces auto et moto', en: 'Car and motorbike parts', photos: 5,
    fields: [{ key: 'compat', fr: 'Compatibilité', en: 'Compatibility' }, { key: 'ref', fr: 'Référence', en: 'Reference' }] },
  { id: 'kids', fr: 'Bébé et enfants', en: 'Baby and kids', photos: 5,
    fields: [{ key: 'age', fr: 'Âge recommandé', en: 'Recommended age' }] },
  { id: 'sport', fr: 'Sport et loisirs', en: 'Sports and leisure', photos: 5,
    fields: [{ key: 'brand', fr: 'Marque', en: 'Brand' }, { key: 'size', fr: 'Taille', en: 'Size' }] },
  { id: 'media', fr: 'Livres, musique et instruments', en: 'Books, music and instruments', photos: 5,
    fields: [{ key: 'title', fr: 'Titre ou instrument', en: 'Title or instrument' }] },
  { id: 'tools', fr: 'Outils et matériel professionnel', en: 'Tools and professional equipment', photos: 5,
    fields: [{ key: 'brand', fr: 'Marque', en: 'Brand' }, { key: 'power', fr: 'Puissance', en: 'Power' }] },
  { id: 'other', fr: 'Autres', en: 'Other', photos: 5, fields: [] },
]

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<CategoryId, Category>

export const ANGLES_FR = ['Face', 'Gauche', 'Droite', 'Dessus', 'Arrière']
export const ANGLES_EN = ['Front', 'Left', 'Right', 'Top', 'Back']

export const DISTRICTS = ['Akwa', 'Bonapriso', 'Bonanjo', 'Deido', 'Bali', 'Makepe', 'Bonamoussadi', 'Logpom', 'Ndokotti', 'Bépanda']

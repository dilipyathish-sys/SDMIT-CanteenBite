import { CanteenMenuItem, Order } from '../types/order';

export const HOTEL_BACKDROP_IMAGE = './src/assets/images/sdmit_canteen_hero_1798556308359.jpg';

export const CANTEEN_MENU: CanteenMenuItem[] = [
  {
    name: 'Masala Dosa',
    category: 'Meals',
    prepMinutes: 6,
    price: 60,
    image: './src/assets/images/food_masala_dosa_1797436072020.jpg',
    scanCode: 'MENU-101',
  },
  {
    name: 'Veg Dum Biryani',
    category: 'Meals',
    prepMinutes: 8,
    price: 110,
    image: './src/assets/images/food_veg_biryani_1797436071792.jpg',
    scanCode: 'MENU-102',
  },
  {
    name: 'Paneer Tikka Roll',
    category: 'Snacks',
    prepMinutes: 5,
    price: 85,
    image: './src/assets/images/food_paneer_roll_1797436070751.jpg',
    scanCode: 'MENU-103',
  },
  {
    name: 'Crispy Samosa Plate (2 pcs)',
    category: 'Snacks',
    prepMinutes: 3,
    price: 35,
    image: './src/assets/images/food_samosa_plate_1797436072331.jpg',
    scanCode: 'MENU-104',
  },
  {
    name: 'Grilled Cheese Sandwich',
    category: 'Snacks',
    prepMinutes: 4,
    price: 70,
    image: './src/assets/images/food_grilled_sandwich_1797436071640.jpg',
    scanCode: 'MENU-105',
  },
  {
    name: 'Iced Cold Coffee',
    category: 'Beverages',
    prepMinutes: 2,
    price: 55,
    image: './src/assets/images/food_cold_coffee_1797436072046.jpg',
    scanCode: 'MENU-106',
  },
  {
    name: 'Chole Bhature Platter',
    category: 'Meals',
    prepMinutes: 7,
    price: 95,
    image: './src/assets/images/food_chole_bhature_1797436714902.jpg',
    scanCode: 'MENU-107',
  },
  {
    name: 'Idli Vada Sambar',
    category: 'Meals',
    prepMinutes: 4,
    price: 50,
    image: './src/assets/images/food_idli_vada_1797436715397.jpg',
    scanCode: 'MENU-108',
  },
  {
    name: 'Veg Hakka Noodles',
    category: 'Meals',
    prepMinutes: 7,
    price: 100,
    image: './src/assets/images/food_hakka_noodles_1797436716211.jpg',
    scanCode: 'MENU-109',
  },
  {
    name: 'Paneer Butter Masala & Naan',
    category: 'Meals',
    prepMinutes: 10,
    price: 140,
    image: './src/assets/images/food_paneer_masala_1797436717808.jpg',
    scanCode: 'MENU-110',
  },
  {
    name: 'Kulhad Masala Chai & Biscuits',
    category: 'Beverages',
    prepMinutes: 3,
    price: 30,
    image: './src/assets/images/food_masala_chai_1797436716453.jpg',
    scanCode: 'MENU-111',
  },
];

export const DEFAULT_CANTEEN_IMAGE = CANTEEN_MENU[0].image;

export function getMenuDetails(foodItem: string): { price: number; image: string; scanCode: string } {
  const match = CANTEEN_MENU.find(
    (item) => item.name.toLowerCase() === foodItem.trim().toLowerCase()
  );
  if (match) {
    return { price: match.price, image: match.image, scanCode: match.scanCode };
  }
  return { price: 50, image: DEFAULT_CANTEEN_IMAGE, scanCode: 'MENU-CUSTOM' };
}

export const ARRAY_CAPACITY = 30;
export const TOTAL_TABLES = 50;
export const TABLE_OPTIONS: string[] = Array.from(
  { length: TOTAL_TABLES },
  (_, idx) => `T-${String(idx + 1).padStart(2, '0')}`
);

export function formatPrice(amount: number): string {
  return `₹${amount}`;
}

export function createSampleOrders(): Order[] {
  return [];
}

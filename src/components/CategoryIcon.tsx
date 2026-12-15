import {
  Bus, BookOpen, Car, Dumbbell, Folder, Gamepad2, Home, Laptop, Leaf,
  Lightbulb, LucideIcon, Music2, Package, PartyPopper, PawPrint, PiggyBank,
  Pill, Pizza, Plane, Shirt, ShoppingBag, ShoppingCart, Tv,
} from 'lucide-react';

/**
 * Las categorías guardan su icono como un emoji en la base de datos (columna
 * `icon`, texto libre), para no tener que migrar nada. Aquí lo traducimos a
 * un icono de línea del mismo estilo que el resto de la app — un emoji nunca
 * se dibuja ya en pantalla, solo se usa como clave de esta tabla.
 */
const MAPA_ICONOS: Record<string, LucideIcon> = {
  '🛒': ShoppingCart,
  '💪': Dumbbell,
  '🚌': Bus,
  '🚗': Car,
  '📺': Tv,
  '✈️': Plane,
  '💊': Pill,
  '🎮': Gamepad2,
  '🏠': Home,
  '💡': Lightbulb,
  '🛍️': ShoppingBag,
  '👕': Shirt,
  '🐷': PiggyBank,
  '🍕': Pizza,
  '📚': BookOpen,
  '🎵': Music2,
  '💻': Laptop,
  '🐾': PawPrint,
  '🌿': Leaf,
  '📁': Folder,
  // Emoji de versiones anteriores de la app que ya no se ofrecen al crear
  // una categoría, pero que categorías antiguas pueden tener guardados.
  '🎉': PartyPopper,
  '📦': Package,
};

export const iconoDeCategoria = (icon?: string | null): LucideIcon => (icon && MAPA_ICONOS[icon]) || Folder;

export const CategoryIcon = ({ icon, className }: { icon?: string | null; className?: string }) => {
  const Icono = iconoDeCategoria(icon);
  return <Icono className={className} aria-hidden />;
};

/** Iconos disponibles para elegir al crear o editar una categoría. */
export const ICONOS_DISPONIBLES = Object.keys(MAPA_ICONOS);

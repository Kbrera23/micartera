import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CategoriesSection } from './CategoriesSection';
import type { Category, Expense } from '@/hooks/useSupabaseFinances';

const noop = async () => {};

const makeCategory = (id: string, name: string, budget: number): Category => ({
  id,
  user_id: 'user-1',
  name,
  color: '#10b981',
  icon: '🛒',
  budget_limit: budget,
  is_default: false,
  created_at: '2026-01-01T00:00:00Z',
});

const makeExpense = (id: string, categoryId: string, amount: number): Expense => ({
  id,
  user_id: 'user-1',
  name: 'Prueba',
  amount,
  is_recurring: false,
  frequency: 'monthly',
  bank: 'santander',
  created_at: '2026-11-05T10:00:00Z',
  category_id: categoryId,
  is_payment_record: false,
});

const renderSection = (categories: Category[], expenses: Expense[]) =>
  render(
    <CategoriesSection
      categories={categories}
      expensesByCategory={[]}
      expenses={expenses}
      onAddCategory={noop}
      onUpdateCategory={noop}
      onDeleteCategory={noop}
    />,
  );

describe('CategoriesSection · línea de presupuesto', () => {
  it('muestra el importe disponible restando el gasto del presupuesto', () => {
    renderSection(
      [makeCategory('cat-1', 'Alimentación', 500)],
      [makeExpense('exp-1', 'cat-1', 120)],
    );

    expect(screen.getByText('Disponible: 380,00€')).toBeInTheDocument();
  });

  it('muestra el excedido cuando el gasto supera el presupuesto', () => {
    renderSection(
      [makeCategory('cat-2', 'Ocio', 100)],
      [makeExpense('exp-2', 'cat-2', 120)],
    );

    expect(screen.getByText('⚠️ Excedido: +20,00€')).toBeInTheDocument();
  });

  it('nunca muestra un disponible negativo', () => {
    renderSection(
      [makeCategory('cat-3', 'Salud', 150)],
      [makeExpense('exp-3', 'cat-3', 150)],
    );

    expect(screen.getByText('Disponible: 0,00€')).toBeInTheDocument();
  });
});

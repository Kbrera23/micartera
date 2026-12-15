import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CurrencyAmountInput } from './CurrencyAmountInput';

describe('CurrencyAmountInput', () => {
  it('muestra el valor con coma decimal y dos decimales, no el número en bruto', () => {
    render(<CurrencyAmountInput value="48.1" onChange={() => {}} />);
    expect(screen.getByRole('textbox')).toHaveValue('48,10');
  });

  it('está vacío cuando el valor está vacío', () => {
    render(<CurrencyAmountInput value="" onChange={() => {}} />);
    expect(screen.getByRole('textbox')).toHaveValue('');
  });

  it('al escribir con coma, emite el valor con punto para parseFloat', () => {
    const onChange = vi.fn();
    const { rerender } = render(<CurrencyAmountInput value="" onChange={onChange} />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '48,15' } });
    expect(onChange).toHaveBeenLastCalledWith('48.15');
    rerender(<CurrencyAmountInput value="48.15" onChange={onChange} />);
    expect(input).toHaveValue('48,15');
  });

  it('ignora letras y un segundo separador decimal', () => {
    const onChange = vi.fn();
    render(<CurrencyAmountInput value="" onChange={onChange} />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '4a8,1,5' } });
    expect(onChange).toHaveBeenLastCalledWith('48.15');
  });
});

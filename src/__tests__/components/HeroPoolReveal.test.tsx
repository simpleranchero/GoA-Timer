import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import HeroPoolReveal from '../../components/HeroPoolReveal';
import { heroes } from '../../data/heroes';

vi.mock('../../context/SoundContext', () => ({ useSound: () => ({ playSound: vi.fn() }) }));

const pool = heroes.slice(0, 4); // Arien, Brogan, Tigerclaw, Wasp
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const pressed = (name: string) => button(name).getAttribute('aria-pressed') === 'true';

function swipe(hero: string, dx: number) {
  const el = button(`Ban ${hero}`);
  const base = { pointerId: 1, pointerType: 'touch', clientY: 100, bubbles: true };
  fireEvent.pointerDown(el, { ...base, clientX: 200 });
  fireEvent.pointerMove(el, { ...base, clientX: 200 + dx });
  fireEvent.pointerUp(el, { ...base, clientX: 200 + dx });
}

describe('HeroPoolReveal marks', () => {
  beforeEach(() => {
    HTMLElement.prototype.setPointerCapture = vi.fn();
    render(<HeroPoolReveal heroes={pool} heroesPerTeam={2} />);
  });
  afterEach(cleanup);

  it('keeps a single mark per hero', () => {
    fireEvent.click(button('Ban Arien'));
    expect(pressed('Ban Arien')).toBe(true);
    fireEvent.click(button('Pick Arien for Blue'));
    expect(pressed('Ban Arien')).toBe(false);
    fireEvent.click(button('Pick Arien for Red'));
    expect(pressed('Pick Arien for Blue')).toBe(false);
    expect(pressed('Pick Arien for Red')).toBe(true);
    fireEvent.click(button('Pick Arien for Red'));
    expect(pressed('Pick Arien for Red')).toBe(false);
  });

  it('swipes left to Blue and right to Red, through unpicked', () => {
    swipe('Arien', -60);
    expect(pressed('Pick Arien for Blue')).toBe(true);
    swipe('Arien', 60);
    expect(pressed('Pick Arien for Blue')).toBe(false);
    expect(pressed('Pick Arien for Red')).toBe(false);
    swipe('Arien', 60);
    expect(pressed('Pick Arien for Red')).toBe(true);
  });

  it('caps a team by button and swipe until a slot is freed', () => {
    fireEvent.click(button('Pick Arien for Blue'));
    fireEvent.click(button('Pick Brogan for Blue'));
    expect(screen.getByText('Blue 2/2')).toBeTruthy();
    expect(button('Pick Wasp for Blue').disabled).toBe(true);
    swipe('Wasp', -60);
    expect(pressed('Pick Wasp for Blue')).toBe(false);
    fireEvent.click(button('Pick Arien for Blue'));
    expect(button('Pick Wasp for Blue').disabled).toBe(false);
  });

  it('counts bans and resets everything', () => {
    fireEvent.click(button('Ban Arien'));
    fireEvent.click(button('Pick Brogan for Red'));
    expect(screen.getByText('Banned 1')).toBeTruthy();
    fireEvent.click(button('Reset'));
    expect(screen.getByText('Banned 0')).toBeTruthy();
    expect(screen.getByText('Red 0/2')).toBeTruthy();
    expect(button('Reset').disabled).toBe(true);
  });
});

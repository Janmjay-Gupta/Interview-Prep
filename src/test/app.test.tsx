import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import App, { AppRoutes } from '../App';
import { STORAGE_KEY } from '../lib/store';

vi.mock('mermaid', () => ({
  default: { initialize: vi.fn(), render: vi.fn(async () => ({ svg: '<svg role="img" aria-label="diagram"></svg>' })) },
}));

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>);
const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');

describe('navigation and pages', () => {
  it('renders the dashboard with an empty state for a new user', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { name: /start your preparation/i })).toBeInTheDocument();
    expect(screen.getByText(/no bookmarks yet/i)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /coding practice/i }).length).toBeGreaterThanOrEqual(2);
  });

  it('opens a topic, shows its sections, and tracks it as in progress', async () => {
    renderAt('/topic/hashmap-internals');
    expect(await screen.findByRole('heading', { level: 1, name: 'HashMap internals' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /internal working: put\(\) step by step/i })).toBeInTheDocument();
    expect(saved().topics['hashmap-internals'].status).toBe('in_progress');
  });

  it('marks a topic completed and persists it', async () => {
    const user = userEvent.setup();
    renderAt('/topic/hashmap-internals');
    const group = await screen.findByRole('group', { name: /topic status/i });
    await user.click(within(group).getByRole('button', { name: 'Completed' }));
    expect(saved().topics['hashmap-internals'].status).toBe('completed');
    expect(within(group).getByRole('button', { name: 'Completed' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows a helpful page for unknown routes and topics', async () => {
    renderAt('/topic/does-not-exist');
    expect(await screen.findByText(/that topic doesn't exist/i)).toBeInTheDocument();
  });

  it('lists subject topics and filters them with the contextual search', async () => {
    const user = userEvent.setup();
    renderAt('/subject/spring');
    await screen.findByRole('heading', { level: 1, name: 'Spring Boot' });
    await user.type(screen.getByRole('searchbox', { name: /search in spring boot/i }), 'n+1');
    expect((await screen.findAllByRole('option')).length).toBeGreaterThan(0);
  });
});

describe('theme', () => {
  it('switches to dark, applies the class and persists the choice', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await user.click(await screen.findByRole('button', { name: 'Dark' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(saved().theme).toBe('dark');
    await user.click(screen.getByRole('button', { name: 'Light' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('applies a saved dark theme on load', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'dark' }));
    const { reloadState } = await import('../lib/store');
    reloadState();
    renderAt('/');
    await screen.findByRole('heading', { name: /start your preparation/i });
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});

describe('global search (Ctrl+K)', () => {
  it('opens, searches across content, supports keyboard selection and navigates', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await screen.findByRole('heading', { name: /start your preparation/i });
    await user.keyboard('{Control>}k{/Control}');
    const input = await screen.findByRole('combobox', { name: 'Search' });
    await user.type(input, 'three sum');
    expect((await screen.findAllByRole('option')).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Coding' }));        // category filter chip
    const options = await screen.findAllByRole('option');
    expect(options[0]).toHaveTextContent(/3Sum/);
    await user.click(input);
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { level: 1, name: '3Sum' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes with Escape and shows an empty state for no matches', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await screen.findByRole('heading', { name: /start your preparation/i });
    await user.keyboard('{Control>}k{/Control}');
    await user.type(await screen.findByRole('combobox', { name: 'Search' }), 'zzzzqqqq');
    expect(await screen.findByText(/no results for/i)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('learning interactions', () => {
  it('bookmarks a question and lists it on the saved page', async () => {
    const user = userEvent.setup();
    renderAt('/topic/equals-hashcode');
    const [first] = await screen.findAllByRole('button', { name: /bookmark question/i });
    await user.click(first!);
    expect(Object.keys(saved().bookmarks)).toHaveLength(1);
    await user.click(screen.getAllByRole('link', { name: /saved and revision/i, hidden: true })[0]!);
    expect(await screen.findByRole('heading', { level: 1, name: /saved and revision/i })).toBeInTheDocument();
    expect(screen.queryByText(/no bookmarks yet/i)).not.toBeInTheDocument();
  });

  it('records a quiz answer and shows the explanation', async () => {
    const user = userEvent.setup();
    renderAt('/topic/hashmap-internals');
    await user.click(await screen.findByRole('radio', { name: /not allocated yet; the table is created lazily/i }));
    expect(await screen.findByText(/correct\./i)).toBeInTheDocument();
    expect(Object.values(saved().quizAnswers)).toContain(true);
  });

  it('keeps coding hints and solutions hidden until opened', async () => {
    const user = userEvent.setup();
    renderAt('/practice/three-sum');
    await screen.findByRole('heading', { level: 1, name: '3Sum' });
    expect(screen.queryByText(/two pointers/i, { selector: 'pre, code' })).not.toBeInTheDocument();
    expect(screen.queryByText(/public class ThreeSum/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /hint 1/i }));
    expect(await screen.findByText(/You already know Two Sum/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /optimized solution/i }));
    expect((await screen.findAllByText(/ThreeSum/)).length).toBeGreaterThan(0);
  });

  it('tracks coding problem status', async () => {
    const user = userEvent.setup();
    renderAt('/practice/two-sum');
    await user.click(await screen.findByRole('button', { name: 'Solved' }));
    expect(saved().problems['two-sum']).toBe('solved');
  });

  it('persists company checklist ticks', async () => {
    const user = userEvent.setup();
    renderAt('/company/epam/checklist');
    const boxes = await screen.findAllByRole('checkbox');
    await user.click(boxes[0]!);
    expect(Object.values(saved().checks)).toContain(true);
  });

  it('collapses the sidebar and remembers it', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await user.click(await screen.findByRole('button', { name: /hide sidebar/i }));
    expect(saved().sidebarCollapsed).toBe(true);
  });
});

describe('application entry', () => {
  it('boots the real App (HashRouter) and navigates with in-app links', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/';
    render(<App />);
    await screen.findByRole('heading', { name: /start your preparation/i });
    await user.click(screen.getAllByRole('link', { name: /company prep/i })[0]!);
    expect(await screen.findByRole('heading', { level: 1, name: 'Company preparation' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/companies');
  });
});

describe('search palette keyboard navigation without a query', () => {
  it('lets you arrow to a "Jump to" item and open it with Enter', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await screen.findByRole('heading', { name: /start your preparation/i });
    await user.keyboard('{Control>}k{/Control}');
    const options = await screen.findAllByRole('option');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}{Enter}');                         // second item: Coding practice
    expect(await screen.findByRole('heading', { level: 1, name: /coding practice/i })).toBeInTheDocument();
  });
});

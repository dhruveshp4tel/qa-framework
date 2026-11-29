import type { Locator, Page } from '@playwright/test';

export type TodoFilter = 'All' | 'Active' | 'Completed';

/** Shape the app stores under localStorage["react-todos"] (checked on the live demo). */
export interface StoredTodo {
  id: string;
  title: string;
  completed: boolean;
}

export const STORAGE_KEY = 'react-todos';

export class TodoPage {
  readonly newTodo: Locator;
  readonly items: Locator;
  readonly titles: Locator;
  readonly count: Locator;
  readonly toggleAll: Locator;
  readonly clearCompleted: Locator;

  constructor(private readonly page: Page) {
    this.newTodo = page.getByPlaceholder('What needs to be done?');
    // The demo ships data-testid on these three, which the project sets as its testIdAttribute.
    this.items = page.getByTestId('todo-item');
    this.titles = page.getByTestId('todo-title');
    this.count = page.getByTestId('todo-count');
    this.toggleAll = page.getByLabel('Mark all as complete');
    this.clearCompleted = page.getByRole('button', { name: 'Clear completed' });
  }

  /** `#/` is the "All" view; a bare "/" would resolve to the site root, not the demo. */
  async goto(): Promise<void> {
    await this.page.goto('#/');
  }

  async add(...titles: string[]): Promise<void> {
    for (const title of titles) {
      await this.newTodo.fill(title);
      await this.newTodo.press('Enter');
    }
  }

  item(title: string): Locator {
    return this.items.filter({
      has: this.page.getByTestId('todo-title').getByText(title, { exact: true }),
    });
  }

  async toggle(title: string): Promise<void> {
    await this.item(title).getByRole('checkbox', { name: 'Toggle Todo' }).click();
  }

  async remove(title: string): Promise<void> {
    const item = this.item(title);
    // The Delete button only appears on hover, as it does for a real user.
    await item.hover();
    await item.getByRole('button', { name: 'Delete' }).click();
  }

  /** Opens the inline editor by double-clicking, like a user would. */
  async startEditing(title: string): Promise<Locator> {
    const item = this.item(title);
    await item.dblclick();
    return item.getByRole('textbox', { name: 'Edit' });
  }

  async rename(from: string, to: string): Promise<void> {
    const editor = await this.startEditing(from);
    await editor.fill(to);
    await editor.press('Enter');
  }

  async showOnly(filter: TodoFilter): Promise<void> {
    await this.page.getByRole('link', { name: filter, exact: true }).click();
  }

  /** Reads what the app saved, to check persistence without relying on the UI alone. */
  async storedTodos(): Promise<StoredTodo[]> {
    return this.page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? '[]') as StoredTodo[],
      STORAGE_KEY,
    );
  }
}

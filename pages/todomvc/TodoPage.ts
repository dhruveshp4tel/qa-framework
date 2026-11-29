import type { Locator, Page } from '@playwright/test';

export type TodoFilter = 'All' | 'Active' | 'Completed';

/** Shape the app stores under localStorage["react-todos"] (checked on the live demo). */
export interface StoredTodo {
  id: string;
  title: string;
  completed: boolean;
}

const STORAGE_KEY = 'react-todos';

export class TodoPage {
  readonly newTodo: Locator;
  readonly items: Locator;
  readonly titles: Locator;
  readonly count: Locator;

  constructor(private readonly page: Page) {
    this.newTodo = page.getByPlaceholder('What needs to be done?');
    // The demo ships data-testid on these three, which the project sets as its testIdAttribute.
    this.items = page.getByTestId('todo-item');
    this.titles = page.getByTestId('todo-title');
    this.count = page.getByTestId('todo-count');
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

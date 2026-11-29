import { test as base, expect } from '@playwright/test';
import { TodoPage } from '../pages/todomvc/TodoPage';

interface TodoFixtures {
  /** Opened on the empty "All" view. Each test has its own context, so localStorage starts empty. */
  todoPage: TodoPage;
}

export const test = base.extend<TodoFixtures>({
  todoPage: async ({ page }, use) => {
    const todoPage = new TodoPage(page);
    await todoPage.goto();
    await use(todoPage);
  },
});

export { expect };

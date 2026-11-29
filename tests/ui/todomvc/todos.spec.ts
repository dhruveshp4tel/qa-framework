import { test, expect } from '../../../fixtures/todomvc.fixture';
import { STORAGE_KEY, type StoredTodo } from '../../../pages/todomvc/TodoPage';

test.describe('Adding todos', () => {
  test('a new todo appears with a singular count', { tag: '@smoke' }, async ({ todoPage }) => {
    await todoPage.add('Buy milk');

    await expect(todoPage.titles).toHaveText(['Buy milk']);
    await expect(todoPage.count).toHaveText('1 item left');
    await expect(todoPage.newTodo).toBeEmpty();
  });

  test('todos keep the order they were added in', async ({ todoPage }) => {
    await todoPage.add('First', 'Second', 'Third');

    await expect(todoPage.titles).toHaveText(['First', 'Second', 'Third']);
    await expect(todoPage.count).toHaveText('3 items left');
  });

  test('surrounding spaces are trimmed and blank entries ignored', async ({ todoPage }) => {
    await todoPage.add('   padded   ', '    ');

    await expect(todoPage.titles).toHaveText(['padded']);
  });

  test('the list and footer are hidden while there are no todos', async ({ todoPage }) => {
    await expect(todoPage.items).toHaveCount(0);
    await expect(todoPage.count).toBeHidden();
    await expect(todoPage.toggleAll).toBeHidden();
  });
});

test.describe('Completing todos', () => {
  test.beforeEach(async ({ todoPage }) => {
    await todoPage.add('Buy milk', 'Walk dog', 'Pay rent');
  });

  test(
    'completing a todo marks it and lowers the count',
    { tag: '@smoke' },
    async ({ todoPage }) => {
      await todoPage.toggle('Walk dog');

      await expect(todoPage.item('Walk dog')).toHaveClass(/completed/);
      await expect(todoPage.item('Buy milk')).not.toHaveClass(/completed/);
      await expect(todoPage.count).toHaveText('2 items left');
    },
  );

  test('a completed todo can be reopened', async ({ todoPage }) => {
    await todoPage.toggle('Walk dog');
    await expect(todoPage.count).toHaveText('2 items left');

    await todoPage.toggle('Walk dog');

    await expect(todoPage.item('Walk dog')).not.toHaveClass(/completed/);
    await expect(todoPage.count).toHaveText('3 items left');
  });

  test('"Mark all as complete" toggles every todo both ways', async ({ todoPage }) => {
    await todoPage.toggleAll.check();
    await expect(todoPage.items).toHaveClass([/completed/, /completed/, /completed/]);
    await expect(todoPage.count).toHaveText('0 items left');

    await todoPage.toggleAll.uncheck();
    await expect(todoPage.items).toHaveClass(['', '', '']);
    await expect(todoPage.count).toHaveText('3 items left');
  });

  test('"Clear completed" removes only completed todos', async ({ todoPage }) => {
    await expect(todoPage.clearCompleted).toBeHidden();
    await todoPage.toggle('Buy milk');
    await todoPage.toggle('Pay rent');

    await todoPage.clearCompleted.click();

    await expect(todoPage.titles).toHaveText(['Walk dog']);
    await expect(todoPage.clearCompleted).toBeHidden();
  });
});

test.describe('Filters', () => {
  test.beforeEach(async ({ todoPage }) => {
    await todoPage.add('Buy milk', 'Walk dog', 'Pay rent');
    await todoPage.toggle('Walk dog');
  });

  const views = [
    { filter: 'Active', hash: '#/active', expected: ['Buy milk', 'Pay rent'] },
    { filter: 'Completed', hash: '#/completed', expected: ['Walk dog'] },
    { filter: 'All', hash: '#/', expected: ['Buy milk', 'Walk dog', 'Pay rent'] },
  ] as const;

  for (const { filter, hash, expected } of views) {
    test(`"${filter}" shows the right todos and updates the URL`, async ({ page, todoPage }) => {
      await todoPage.showOnly(filter);

      // A one-off read straight after the click showed the old list during exploration;
      // toHaveText retries until the re-render lands, so this cannot race.
      await expect(todoPage.titles).toHaveText([...expected]);
      await expect(page).toHaveURL(new RegExp(`${hash.replace('/', '\\/')}$`));
    });
  }
});

test.describe('Editing and deleting', () => {
  test.beforeEach(async ({ todoPage }) => {
    await todoPage.add('Buy milk', 'Walk dog');
  });

  test('double-click, type and Enter renames a todo', async ({ todoPage }) => {
    await todoPage.rename('Walk dog', 'Walk the cat');

    await expect(todoPage.titles).toHaveText(['Buy milk', 'Walk the cat']);
  });

  test('Escape cancels an edit', async ({ todoPage }) => {
    const editor = await todoPage.startEditing('Walk dog');
    await editor.fill('Something else');

    await editor.press('Escape');

    await expect(todoPage.titles).toHaveText(['Buy milk', 'Walk dog']);
    await expect(editor).toBeHidden();
  });

  test('saving an empty title deletes the todo', async ({ todoPage }) => {
    await todoPage.rename('Walk dog', '');

    await expect(todoPage.titles).toHaveText(['Buy milk']);
  });

  test('the delete button removes a todo', async ({ todoPage }) => {
    await todoPage.remove('Buy milk');

    await expect(todoPage.titles).toHaveText(['Walk dog']);
    await expect(todoPage.count).toHaveText('1 item left');
  });
});

test.describe('Persistence', () => {
  test('todos and their state survive a reload', async ({ page, todoPage }) => {
    await todoPage.add('Buy milk', 'Walk dog');
    await todoPage.toggle('Walk dog');

    await page.reload();

    await expect(todoPage.titles).toHaveText(['Buy milk', 'Walk dog']);
    await expect(todoPage.item('Walk dog')).toHaveClass(/completed/);
    // Check what was actually saved, not only what is drawn.
    expect(await todoPage.storedTodos()).toEqual([
      expect.objectContaining({ title: 'Buy milk', completed: false }),
      expect.objectContaining({ title: 'Walk dog', completed: true }),
    ]);
  });

  test('todos already in storage are shown on load', async ({ page, todoPage }) => {
    // Seeding state directly is much faster than clicking through the UI to build it.
    const seeded: StoredTodo[] = [
      { id: 'a', title: 'Seeded one', completed: false },
      { id: 'b', title: 'Seeded two', completed: true },
    ];
    await page.evaluate(([key, todos]) => localStorage.setItem(key, JSON.stringify(todos)), [
      STORAGE_KEY,
      seeded,
    ] as const);

    await page.reload();

    await expect(todoPage.titles).toHaveText(['Seeded one', 'Seeded two']);
    await expect(todoPage.count).toHaveText('1 item left');
  });
});

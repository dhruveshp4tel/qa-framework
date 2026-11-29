import { test, expect } from '../../../fixtures/todomvc.fixture';

test.describe('TodoMVC', { tag: '@regression' }, () => {
  test('new todos appear in order and are counted', { tag: '@smoke' }, async ({ todoPage }) => {
    await todoPage.add('Buy milk', '   Walk dog   ');

    // Titles are trimmed, the input clears, and the count tracks open todos.
    await expect(todoPage.titles).toHaveText(['Buy milk', 'Walk dog']);
    await expect(todoPage.newTodo).toBeEmpty();
    await expect(todoPage.count).toHaveText('2 items left');
  });

  test('completing a todo marks it done and lowers the count', async ({ todoPage }) => {
    await todoPage.add('Buy milk', 'Walk dog');

    await todoPage.toggle('Walk dog');

    await expect(todoPage.item('Walk dog')).toHaveClass(/completed/);
    await expect(todoPage.item('Buy milk')).not.toHaveClass(/completed/);
    await expect(todoPage.count).toHaveText('1 item left');
  });

  test('Active and Completed filters show the right todos', async ({ page, todoPage }) => {
    await todoPage.add('Buy milk', 'Walk dog', 'Pay rent');
    await todoPage.toggle('Walk dog');

    // A one-off read straight after the click showed the old list during exploration;
    // toHaveText retries until the re-render lands, so these cannot race.
    await todoPage.showOnly('Active');
    await expect(todoPage.titles).toHaveText(['Buy milk', 'Pay rent']);
    await expect(page).toHaveURL(/#\/active$/);

    await todoPage.showOnly('Completed');
    await expect(todoPage.titles).toHaveText(['Walk dog']);
    await expect(page).toHaveURL(/#\/completed$/);
  });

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
});

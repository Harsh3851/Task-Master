import { render, screen } from '@testing-library/react';
import { addDays, toISODate, type Task } from '@taskmaster/shared';
import { describe, expect, it } from 'vitest';
import { TaskCardView } from '@/features/board/TaskCard';

const user = { id: 'u1', name: 'Aisha Khan', email: 'a@x.dev', avatarColor: '#db2777' };
const labels = [
  { id: 'l1', name: 'Frontend', color: '#0ea5e9' },
  { id: 'l2', name: 'Bug', color: '#ef4444' },
];

const task = (overrides: Partial<Task> = {}): Task => ({
  id: 't1',
  projectId: 'p1',
  number: 7,
  key: 'ATL-7',
  title: 'Fix the date picker in Safari',
  description: '',
  status: 'in_progress',
  priority: 'urgent',
  assignee: user,
  reporter: user,
  labels: ['l2'],
  dueDate: null,
  estimate: 3,
  checklist: [
    { id: 'c1', text: 'Repro', done: true },
    { id: 'c2', text: 'Fix', done: false },
  ],
  order: 1024,
  completedAt: null,
  commentCount: 2,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides,
});

describe('TaskCardView', () => {
  it('shows the key, title, labels, assignee and progress', () => {
    render(<TaskCardView task={task()} labels={labels} />);
    expect(screen.getByText('ATL-7')).toBeInTheDocument();
    expect(screen.getByText('Fix the date picker in Safari')).toBeInTheDocument();
    expect(screen.getByText('Bug')).toBeInTheDocument();
    expect(screen.queryByText('Frontend')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Aisha Khan')).toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(screen.getByLabelText('2 comments')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Urgent priority' })).toBeInTheDocument();
  });

  it('highlights overdue tasks but not completed ones', () => {
    const past = toISODate(addDays(new Date(), -3));
    const { rerender } = render(<TaskCardView task={task({ dueDate: past })} labels={labels} />);
    expect(screen.getByTitle('Overdue')).toHaveClass('text-danger');
    rerender(<TaskCardView task={task({ dueDate: past, status: 'done' })} labels={labels} />);
    expect(screen.queryByTitle('Overdue')).not.toBeInTheDocument();
  });

  it('shows friendly relative due dates', () => {
    render(
      <TaskCardView task={task({ dueDate: toISODate(addDays(new Date(), 1)) })} labels={labels} />,
    );
    expect(screen.getByText('Tomorrow')).toBeInTheDocument();
  });
});

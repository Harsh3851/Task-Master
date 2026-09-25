import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Kbd } from '@/components/ui/Feedback';

const shortcuts: [string, string][] = [
  ['C', 'Create a task'],
  ['/', 'Search tasks'],
  ['B', 'Go to board'],
  ['L', 'Go to list'],
  ['D', 'Go to dashboard'],
  ['M', 'Go to my tasks'],
  ['?', 'Show keyboard shortcuts'],
  ['Esc', 'Close dialog or task panel'],
];

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Keyboard shortcuts"
        description="Work faster without leaving the keyboard."
        className="max-w-sm"
      >
        <ul className="divide-y divide-line">
          {shortcuts.map(([key, label]) => (
            <li key={key} className="flex items-center justify-between py-2 text-sm">
              <span className="text-fg-muted">{label}</span>
              <Kbd>{key}</Kbd>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-fg-subtle">
          On the board, focus a card and press Space to pick it up, arrow keys to move it and Space
          again to drop.
        </p>
      </DialogContent>
    </Dialog>
  );
}

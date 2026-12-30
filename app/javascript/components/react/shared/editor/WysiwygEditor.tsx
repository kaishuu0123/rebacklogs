import type { Editor } from '@milkdown/kit/core';
import {
  createCodeBlockCommand,
  toggleEmphasisCommand,
  toggleLinkCommand,
  toggleStrongCommand,
  turnIntoTextCommand,
  wrapInBlockquoteCommand,
  wrapInBulletListCommand,
  wrapInHeadingCommand,
  wrapInOrderedListCommand,
} from '@milkdown/kit/preset/commonmark';
import {
  insertTableCommand,
  toggleStrikethroughCommand,
} from '@milkdown/kit/preset/gfm';
import {
  callCommand,
  getMarkdown,
  insert,
  replaceAll,
} from '@milkdown/kit/utils';
import {
  Bold,
  Heading,
  Italic,
  Link,
  List,
  ListChecks,
  ListOrdered,
  Quote,
  SquareCode,
  Strikethrough,
  Table,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import type { InsertRef } from './MarkdownEditor';
import { createEditor, focusEditor, toggleTaskList } from './milkdown';
import { preserveMarkdown } from './preserveMarkdown';

export default function WysiwygEditor({
  value,
  onChange,
  autoFocus,
  height,
  screen = false,
  insertRef,
}: {
  value: string;
  onChange: (value: string) => void;
  autoFocus: boolean;
  height: number;
  screen?: boolean;
  insertRef: InsertRef;
}) {
  const { t } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const originalRef = useRef(value);
  const serializedRef = useRef('');
  // この部品から最後に外へ出した内容。違う値が来たら、外で変えられた
  const emittedRef = useRef(value);
  const valueRef = useRef(value);
  valueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // biome-ignore lint/correctness/useExhaustiveDependencies: 作るのは開いたときだけ
  useEffect(() => {
    const root = document.createElement('div');
    rootRef.current?.append(root);
    let ready = false;
    let disposed = false;
    const created = createEditor(root, valueRef.current, (serialize) => {
      if (!ready) return;
      const next = preserveMarkdown(
        originalRef.current,
        serializedRef.current,
        serialize(),
      );
      emittedRef.current = next;
      onChangeRef.current(next);
    });
    created.then((instance) => {
      if (disposed) return;
      originalRef.current = valueRef.current;
      serializedRef.current = instance.action(getMarkdown());
      ready = true;
      setEditor(instance);
      if (autoFocus) focusEditor(instance);
    });
    return () => {
      disposed = true;
      created.then((instance) => instance.destroy());
      root.remove();
    };
  }, []);

  // コメントを送って空にしたときなど
  useEffect(() => {
    if (!editor || value === emittedRef.current) return;
    emittedRef.current = value;
    originalRef.current = value;
    // 入れ替えの通知が出ても、元の文章として扱われるようにする
    serializedRef.current = '';
    editor.action(replaceAll(value, true));
    serializedRef.current = editor.action(getMarkdown());
  }, [editor, value]);

  useEffect(() => {
    if (!editor) return;
    insertRef.current = (markdown) => {
      editor.action(insert(markdown, true));
      focusEditor(editor);
    };
  }, [editor, insertRef]);

  const run = (command: Parameters<typeof callCommand>) => {
    if (!editor) return;
    editor.action(callCommand(...command));
    focusEditor(editor);
  };

  const addLink = () => {
    const href = window.prompt(t('message.enterUrl'));
    if (href) run([toggleLinkCommand.key, { href }]);
  };

  // 0 は本文
  const headings = [0, 1, 2, 3];
  const setHeading = (level: number) =>
    run(
      level === 0
        ? [turnIntoTextCommand.key]
        : [wrapInHeadingCommand.key, level],
    );
  const toolClass = `inline-flex shrink-0 cursor-pointer items-center justify-center rounded hover:bg-accent ${screen ? 'size-11' : 'h-7 w-7'}`;

  const tools = [
    {
      label: t('editor.bold'),
      icon: Bold,
      onClick: () => run([toggleStrongCommand.key]),
    },
    {
      label: t('editor.italic'),
      icon: Italic,
      onClick: () => run([toggleEmphasisCommand.key]),
    },
    {
      label: t('editor.strike'),
      icon: Strikethrough,
      onClick: () => run([toggleStrikethroughCommand.key]),
    },
    {
      label: t('editor.list'),
      icon: List,
      onClick: () => run([wrapInBulletListCommand.key]),
    },
    {
      label: t('editor.orderedList'),
      icon: ListOrdered,
      onClick: () => run([wrapInOrderedListCommand.key]),
    },
    {
      label: t('editor.taskList'),
      icon: ListChecks,
      onClick: () => {
        if (!editor) return;
        toggleTaskList(editor);
        focusEditor(editor);
      },
    },
    {
      label: t('editor.quote'),
      icon: Quote,
      onClick: () => run([wrapInBlockquoteCommand.key]),
    },
    {
      label: t('editor.code'),
      icon: SquareCode,
      onClick: () => run([createCodeBlockCommand.key]),
    },
    {
      label: t('editor.table'),
      icon: Table,
      onClick: () => run([insertTableCommand.key, { row: 3, col: 3 }]),
    },
    { label: t('editor.link'), icon: Link, onClick: addLink },
  ];

  return (
    <>
      <div
        className={`flex gap-0.5 overflow-x-auto bg-muted/30 px-1 py-0.5 ${screen ? 'order-last shrink-0 border-t' : 'border-b'}`}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={t('editor.heading')}
              title={t('editor.heading')}
              className={toolClass}
            >
              <Heading size={14} />
            </button>
          </DropdownMenuTrigger>
          {/* 閉じたあとは、ボタンではなく本文へ戻す */}
          <DropdownMenuContent
            align="start"
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              if (editor) focusEditor(editor);
            }}
          >
            {headings.map((level) => (
              <DropdownMenuItem key={level} onSelect={() => setHeading(level)}>
                {level === 0
                  ? t('editor.paragraph')
                  : t('editor.headingLevel', { level })}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {tools.map(({ label, icon: Icon, onClick }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            title={label}
            // 選択している範囲を保つ
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClick}
            className={toolClass}
          >
            <Icon size={14} />
          </button>
        ))}
      </div>
      <div
        ref={rootRef}
        style={screen ? undefined : { height }}
        className={`wysiwyg prose prose-sm max-w-none overflow-y-auto px-3 ${screen ? 'min-h-0 flex-1 text-base' : 'text-sm'}`}
      />
    </>
  );
}

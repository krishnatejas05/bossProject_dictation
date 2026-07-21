import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  List,
  ListOrdered,
  Heading1,
  Heading2,
  Pilcrow,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Undo2,
  Redo2,
} from "lucide-react";

function TB({ children, onClick, active, disabled, label, testId }) {
  return (
    <button
      type="button"
      data-testid={testId}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md border text-[#0F172A] dark:text-[#E2E8F0] transition-colors ${
        active
          ? "bg-[#0F172A] text-white border-[#0F172A]"
          : "bg-white dark:bg-[#111827] border-[#E4E4E7] dark:border-[#1F2937] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] dark:bg-[#1F2937]"
      } disabled:opacity-40 disabled:cursor-not-allowed`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-1 h-6 w-px bg-[#E4E4E7]" />;
}

export default function EditorToolbar({ editor }) {
  if (!editor) return null;
  const chain = () => editor.chain().focus();

  return (
    <div className="sticky top-[57px] z-20 flex flex-wrap items-center gap-1.5 border-b border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] px-4 py-2 rounded-t-lg">
      <TB
        testId="tb-bold"
        label="Bold"
        active={editor.isActive("bold")}
        onClick={() => chain().toggleBold().run()}
      >
        <Bold className="h-4 w-4" />
      </TB>
      <TB
        testId="tb-italic"
        label="Italic"
        active={editor.isActive("italic")}
        onClick={() => chain().toggleItalic().run()}
      >
        <Italic className="h-4 w-4" />
      </TB>
      <TB
        testId="tb-underline"
        label="Underline"
        active={editor.isActive("underline")}
        onClick={() => chain().toggleUnderline().run()}
      >
        <UnderlineIcon className="h-4 w-4" />
      </TB>

      <Divider />

      <TB
        testId="tb-h1"
        label="Heading 1"
        active={editor.isActive("heading", { level: 1 })}
        onClick={() => chain().toggleHeading({ level: 1 }).run()}
      >
        <Heading1 className="h-4 w-4" />
      </TB>
      <TB
        testId="tb-h2"
        label="Heading 2"
        active={editor.isActive("heading", { level: 2 })}
        onClick={() => chain().toggleHeading({ level: 2 }).run()}
      >
        <Heading2 className="h-4 w-4" />
      </TB>
      <TB
        testId="tb-paragraph"
        label="Normal text"
        active={editor.isActive("paragraph")}
        onClick={() => chain().setParagraph().run()}
      >
        <Pilcrow className="h-4 w-4" />
      </TB>

      <Divider />

      <TB
        testId="tb-bullet"
        label="Bullet list"
        active={editor.isActive("bulletList")}
        onClick={() => chain().toggleBulletList().run()}
      >
        <List className="h-4 w-4" />
      </TB>
      <TB
        testId="tb-ordered"
        label="Numbered list"
        active={editor.isActive("orderedList")}
        onClick={() => chain().toggleOrderedList().run()}
      >
        <ListOrdered className="h-4 w-4" />
      </TB>

      <Divider />

      <TB
        testId="tb-align-left"
        label="Align left"
        active={editor.isActive({ textAlign: "left" })}
        onClick={() => chain().setTextAlign("left").run()}
      >
        <AlignLeft className="h-4 w-4" />
      </TB>
      <TB
        testId="tb-align-center"
        label="Align center"
        active={editor.isActive({ textAlign: "center" })}
        onClick={() => chain().setTextAlign("center").run()}
      >
        <AlignCenter className="h-4 w-4" />
      </TB>
      <TB
        testId="tb-align-right"
        label="Align right"
        active={editor.isActive({ textAlign: "right" })}
        onClick={() => chain().setTextAlign("right").run()}
      >
        <AlignRight className="h-4 w-4" />
      </TB>

      <Divider />

      <TB
        testId="tb-undo"
        label="Undo"
        disabled={!editor.can().undo()}
        onClick={() => chain().undo().run()}
      >
        <Undo2 className="h-4 w-4" />
      </TB>
      <TB
        testId="tb-redo"
        label="Redo"
        disabled={!editor.can().redo()}
        onClick={() => chain().redo().run()}
      >
        <Redo2 className="h-4 w-4" />
      </TB>
    </div>
  );
}

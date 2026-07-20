import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import EditorToolbar from "@/components/EditorToolbar";

const AUTOSAVE_INTERVAL_MS = 3000;

const RichTextEditor = forwardRef(function RichTextEditor(
  { initialHtml = "", onAutosave, interim = "" },
  ref,
) {
  const lastSavedRef = useRef("");
  const timerRef = useRef(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2] },
      }),
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content: initialHtml || "<p></p>",
    editorProps: {
      attributes: {
        class: "tiptap px-8 py-8 sm:px-12 sm:py-10",
        "data-testid": "rich-text-editor",
      },
    },
  });

  useImperativeHandle(ref, () => editor, [editor]);

  // Autosave every N seconds if content changed
  useEffect(() => {
    if (!editor) return;
    timerRef.current = setInterval(() => {
      const html = editor.getHTML();
      if (html !== lastSavedRef.current) {
        lastSavedRef.current = html;
        onAutosave && onAutosave(html);
      }
    }, AUTOSAVE_INTERVAL_MS);
    return () => clearInterval(timerRef.current);
  }, [editor, onAutosave]);

  // Save immediately when tab is hidden / before unload
  useEffect(() => {
    if (!editor) return;
    const flush = () => {
      const html = editor.getHTML();
      if (html !== lastSavedRef.current) {
        lastSavedRef.current = html;
        onAutosave && onAutosave(html);
      }
    };
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [editor, onAutosave]);

  return (
    <div>
      <EditorToolbar editor={editor} />
      <div className="relative">
        <EditorContent editor={editor} />
        {interim && (
          <div className="pointer-events-none absolute bottom-2 right-4 max-w-[70%] truncate text-xs italic text-[#A1A1AA]">
            {interim}
          </div>
        )}
      </div>
    </div>
  );
});

export default RichTextEditor;

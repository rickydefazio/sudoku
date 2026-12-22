import { X } from "lucide-react";
import { useEffect, useRef } from "react";

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-labelledby="dialog-title"
      onClick={(event) => {
        if (event.target === ref.current) close();
      }}
    >
      <div className="p-6 sm:p-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="dialog-title" className="text-2xl font-bold">
            {title}
          </h2>
          <button className="icon-button -mr-2" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

import { Plus, Trash2 } from "lucide-react";
import type { KeyValue } from "../types/pingbox";
import { uid } from "../utils/urlParams";

interface KeyValueEditorProps {
  items: KeyValue[];
  onChange: (next: KeyValue[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
}

export function KeyValueEditor({
  items,
  onChange,
  keyPlaceholder = "Key",
  valuePlaceholder = "Value",
}: KeyValueEditorProps) {
  const handleUpdate = (id: string, patch: Partial<KeyValue>) => {
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleDelete = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const handleAdd = () => {
    onChange([...items, { id: uid("kv"), key: "", value: "", enabled: true }]);
  };

  return (
    <div className="space-y-1.5">
      <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <table className="w-full text-xs border-collapse">
          <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="w-8 py-1.5 px-2 text-center" />
              <th className="py-1.5 px-2.5 text-left font-medium">Key</th>
              <th className="py-1.5 px-2.5 text-left font-medium">Value</th>
              <th className="w-9 py-1.5 px-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="py-4 text-center text-slate-400 text-xs"
                >
                  暂无参数，点击下方按钮添加
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.id} className="group">
                  <td className="py-1 px-2 text-center">
                    <input
                      type="checkbox"
                      checked={row.enabled}
                      onChange={(e) =>
                        handleUpdate(row.id, { enabled: e.target.checked })
                      }
                      className="accent-indigo-600 cursor-pointer"
                    />
                  </td>
                  <td className="py-1 px-1.5">
                    <input
                      type="text"
                      value={row.key}
                      onChange={(e) =>
                        handleUpdate(row.id, { key: e.target.value })
                      }
                      placeholder={keyPlaceholder}
                      className={`w-full px-2 py-1 rounded bg-transparent focus:bg-slate-100 dark:focus:bg-slate-800 outline-none font-mono ${
                        row.enabled
                          ? "text-slate-800 dark:text-slate-100"
                          : "text-slate-400 line-through"
                      }`}
                    />
                  </td>
                  <td className="py-1 px-1.5">
                    <input
                      type="text"
                      value={row.value}
                      onChange={(e) =>
                        handleUpdate(row.id, { value: e.target.value })
                      }
                      placeholder={valuePlaceholder}
                      className={`w-full px-2 py-1 rounded bg-transparent focus:bg-slate-100 dark:focus:bg-slate-800 outline-none font-mono ${
                        row.enabled
                          ? "text-slate-800 dark:text-slate-100"
                          : "text-slate-400 line-through"
                      }`}
                    />
                  </td>
                  <td className="py-1 px-1.5 text-center">
                    <button
                      onClick={() => handleDelete(row.id)}
                      className="p-1 rounded text-slate-400 hover:text-rose-500 opacity-60 group-hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <button
        onClick={handleAdd}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 transition cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        添加一行
      </button>
    </div>
  );
}

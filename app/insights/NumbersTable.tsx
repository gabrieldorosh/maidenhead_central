'use client';

import { useRef } from 'react';

import { useEdgeFade } from '../hooks/useEdgeFade';

interface NumbersTableProps {
    caption: string;
    head: string[]; // the first names the rows
    rows: string[][];
    fileName: string; // for the download, without .csv
}

const cell = (text: string) => (/[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);

// The figures behind a chart, closed until asked for, with a file for Excel
const NumbersTable: React.FC<NumbersTableProps> = ({ caption, head, rows, fileName }) => {
    const tableRef = useRef<HTMLDivElement>(null);
    useEdgeFade(tableRef);

    const download = () => {
        // The mark at the start tells Excel the file has £ signs in it
        const text = `\uFEFF${[head, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')}`;
        const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `${fileName}.csv`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    return (
        <details className="mt-10">
            <summary className="min-h-[44px] cursor-pointer py-2.5 font-semibold text-primary">Show the numbers</summary>
            <div className="mt-2 overflow-hidden rounded-2xl border border-line">
                <div ref={tableRef} className="max-h-[480px] overflow-auto">
                    <table className="w-full min-w-[520px] text-sm">
                        <caption className="sr-only">{caption}</caption>
                        <thead className="bg-band text-slate-700">
                            <tr>
                                {head.map((label, i) => (
                                    <th key={label} scope="col" className={`px-4 py-3 font-semibold ${i ? 'text-right' : 'text-left'}`}>{label}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line tabular-nums">
                            {rows.map(([name, ...values]) => (
                                <tr key={name}>
                                    <th scope="row" className="px-4 py-2.5 text-left font-semibold text-ink">{name}</th>
                                    {values.map((value, i) => <td key={head[i + 1]} className="px-4 py-2.5 text-right">{value}</td>)}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            <button type="button" onClick={download} className="mt-1 min-h-[44px] text-sm font-semibold text-primary">Download for Excel</button>
        </details>
    );
};

export default NumbersTable;

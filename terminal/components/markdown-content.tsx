import type { ReactNode } from "react";

type MarkdownContentProps = {
	content: string;
	className?: string;
};

type Block =
	| { type: "heading"; level: number; text: string }
	| { type: "paragraph"; text: string }
	| { type: "ul"; items: string[] }
	| { type: "ol"; items: string[] }
	| { type: "checklist"; items: Array<{ text: string; checked: boolean }> }
	| { type: "divider" }
	| {
			type: "table";
			headers: string[];
			rows: string[][];
	  }
	| { type: "code"; code: string; language: string | null };

function splitTableRow(line: string): string[] {
	const normalized = line.trim().replace(/^\||\|$/g, "");
	return normalized.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
	const cells = splitTableRow(line);

	return (
		cells.length > 0 &&
		cells.every((cell) => /^:?-{3,}:?$/.test(cell))
	);
}

function isTableRow(line: string): boolean {
	return line.includes("|") && splitTableRow(line).length > 1;
}

function renderInline(text: string): ReactNode[] {
	const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);

	return parts.filter(Boolean).map((part, index) => {
		if (part.startsWith("**") && part.endsWith("**")) {
			return <strong key={index}>{part.slice(2, -2)}</strong>;
		}

		if (part.startsWith("`") && part.endsWith("`")) {
			return <code key={index}>{part.slice(1, -1)}</code>;
		}

		return <span key={index}>{part}</span>;
	});
}

function parseMarkdown(content: string): Block[] {
	const lines = content.replace(/\r\n/g, "\n").trim().split("\n");
	const blocks: Block[] = [];
	let paragraphLines: string[] = [];
	let listType: "ul" | "ol" | "checklist" | null = null;
	let listItems: Array<string | { text: string; checked: boolean }> = [];
	let codeFence: { language: string | null; lines: string[] } | null = null;

	const flushParagraph = () => {
		if (paragraphLines.length === 0) {
			return;
		}

		blocks.push({
			type: "paragraph",
			text: paragraphLines.join("\n")
		});
		paragraphLines = [];
	};

	const flushList = () => {
		if (!listType || listItems.length === 0) {
			listType = null;
			listItems = [];
			return;
		}

		if (listType === "checklist") {
			blocks.push({
				type: "checklist",
				items: listItems as Array<{ text: string; checked: boolean }>
			});
		} else {
			blocks.push({
				type: listType,
				items: listItems as string[]
			});
		}
		listType = null;
		listItems = [];
	};

	const flushCodeFence = () => {
		if (!codeFence) {
			return;
		}

		blocks.push({
			type: "code",
			code: codeFence.lines.join("\n"),
			language: codeFence.language
		});
		codeFence = null;
	};

	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index];
		const trimmed = line.trim();
		const fenceMatch = /^```([\w+-]+)?\s*$/.exec(trimmed);

		if (fenceMatch) {
			flushParagraph();
			flushList();

			if (codeFence) {
				flushCodeFence();
			} else {
				codeFence = {
					language: fenceMatch[1] || null,
					lines: []
				};
			}
			continue;
		}

		if (codeFence) {
			codeFence.lines.push(line);
			continue;
		}

		if (!trimmed) {
			flushParagraph();
			flushList();
			continue;
		}

		if (/^---+$/.test(trimmed)) {
			flushParagraph();
			flushList();
			blocks.push({ type: "divider" });
			continue;
		}

		const nextLine = lines[index + 1]?.trim() ?? "";
		if (isTableRow(trimmed) && isTableSeparator(nextLine)) {
			flushParagraph();
			flushList();

			const headers = splitTableRow(trimmed);
			const rows: string[][] = [];
			let tableLineIndex = index + 2;

			while (tableLineIndex < lines.length) {
				const tableLine = lines[tableLineIndex]?.trim() ?? "";
				if (!tableLine || !isTableRow(tableLine)) {
					break;
				}

				rows.push(splitTableRow(tableLine));
				tableLineIndex += 1;
			}

			blocks.push({
				type: "table",
				headers,
				rows
			});

			index = tableLineIndex - 1;
			continue;
		}

		const headingMatch = /^(#{1,6})\s+(.*)$/.exec(trimmed);
		if (headingMatch) {
			flushParagraph();
			flushList();
			blocks.push({
				type: "heading",
				level: headingMatch[1].length,
				text: headingMatch[2]
			});
			continue;
		}

		const unorderedMatch = /^[-*]\s+(.*)$/.exec(trimmed);
		if (unorderedMatch) {
			flushParagraph();
			const checklistMatch = /^\[( |x|X)\]\s+(.*)$/.exec(unorderedMatch[1]);
			const nextListType = checklistMatch ? "checklist" : "ul";
			if (listType && listType !== nextListType) {
				flushList();
			}
			listType = nextListType;
			if (checklistMatch) {
				listItems.push({
					checked: checklistMatch[1].toLowerCase() === "x",
					text: checklistMatch[2]
				});
			} else {
				listItems.push(unorderedMatch[1]);
			}
			continue;
		}

		const orderedMatch = /^\d+[.)]\s+(.*)$/.exec(trimmed);
		if (orderedMatch) {
			flushParagraph();
			if (listType && listType !== "ol") {
				flushList();
			}
			listType = "ol";
			listItems.push(orderedMatch[1]);
			continue;
		}

		flushList();
		paragraphLines.push(trimmed);
	}

	flushParagraph();
	flushList();
	flushCodeFence();

	return blocks;
}

export function MarkdownContent({
	content,
	className
}: MarkdownContentProps) {
	const blocks = parseMarkdown(content);

	return (
		<div className={className}>
			{blocks.map((block, index) => {
				if (block.type === "heading") {
					if (block.level <= 1) {
						return <h3 key={index}>{renderInline(block.text)}</h3>;
					}

					if (block.level === 2) {
						return <h4 key={index}>{renderInline(block.text)}</h4>;
					}

					if (block.level === 3) {
						return <h5 key={index}>{renderInline(block.text)}</h5>;
					}

					return <h6 key={index}>{renderInline(block.text)}</h6>;
				}

				if (block.type === "ul") {
					return (
						<ul key={index}>
							{block.items.map((item, itemIndex) => (
								<li key={itemIndex}>{renderInline(item)}</li>
							))}
						</ul>
					);
				}

				if (block.type === "ol") {
					return (
						<ol key={index}>
							{block.items.map((item, itemIndex) => (
								<li key={itemIndex}>{renderInline(item)}</li>
							))}
						</ol>
					);
				}

				if (block.type === "checklist") {
					return (
						<ul key={index} className="markdown-content__checklist">
							{block.items.map((item, itemIndex) => (
								<li
									key={itemIndex}
									className={
										item.checked
											? "markdown-content__checklist-item markdown-content__checklist-item--checked"
											: "markdown-content__checklist-item"
									}
								>
									<span
										className={
											item.checked
												? "markdown-content__checkbox markdown-content__checkbox--checked"
												: "markdown-content__checkbox"
										}
										aria-hidden="true"
									>
										{item.checked ? "✓" : ""}
									</span>
									<span>{renderInline(item.text)}</span>
								</li>
							))}
						</ul>
					);
				}

				if (block.type === "divider") {
					return <hr key={index} />;
				}

				if (block.type === "table") {
					return (
						<div key={index} className="markdown-content__table-wrap">
							<table className="markdown-content__table">
								<thead>
									<tr>
										{block.headers.map((header, headerIndex) => (
											<th key={headerIndex}>{renderInline(header)}</th>
										))}
									</tr>
								</thead>
								<tbody>
									{block.rows.map((row, rowIndex) => (
										<tr key={rowIndex}>
											{block.headers.map((_, cellIndex) => (
												<td key={cellIndex}>
													{renderInline(row[cellIndex] ?? "")}
												</td>
											))}
										</tr>
									))}
								</tbody>
							</table>
						</div>
					);
				}

				if (block.type === "code") {
					return (
						<pre key={index} data-language={block.language ?? undefined}>
							<code>{block.code}</code>
						</pre>
					);
				}

				return <p key={index}>{renderInline(block.text)}</p>;
			})}
		</div>
	);
}

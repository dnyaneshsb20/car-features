import React, { useState } from "react";
import { Check, Copy, ExternalLink, Flag, Mail } from "lucide-react";

export interface InsightCardData {
  id?: string | number;
  category?: string;
  date?: string;
  title: string;
  description?: string;
  impactLabel?: string;
  impact?: string;
  oems?: string[];
  articleUrl?: string;
  platform_url?: string;
  flagged?: boolean;
  type?: "risk" | "opportunity";
}

// Helper function to truncate text
function truncate(text: string | undefined, maxLen: number): string {
  if (!text) return '';
  return text.length > maxLen ? text.slice(0, maxLen).trim() + '…' : text;
}

// Function to share article via Outlook Web
function shareArticleViaOutlookWeb(article: InsightCardData) {
  console.log("Sharing article via Outlook Web:", article);
  const subject = encodeURIComponent(`Article: ${article.title}`);

  const briefText = truncate(article.description, 350);
  const impactText = truncate(article.impact, 350);

  const bodyText = `${article.title}

    Brief:
    ${briefText}

    Impact:
    ${impactText}

    News URL:
    ${article.articleUrl || ''}

    Platform URL: 
    ${article.platform_url || ''}
    `;

  const body = encodeURIComponent(bodyText);
  const composeUrl = `https://outlook.office.com/mail/deeplink/compose?subject=${subject}&body=${body}`;

  // Fallback for long URLs
  if (composeUrl.length > 1800) {
    const fallbackBody = encodeURIComponent(`${article.title}

    News URL:
    ${article.articleUrl || ''}

    Platform URL: 
    ${article.platform_url || ''}
    
    `);

    window.open(
      `https://outlook.office.com/mail/deeplink/compose?subject=${subject}&body=${fallbackBody}`,
      '_blank'
    );
  } else {
    window.open(composeUrl, '_blank');
  }
}
interface InsightCardProps {
  data: InsightCardData;
  onFlag?: (data: InsightCardData) => void;
  onCopyLink?: (data: InsightCardData) => void;
  onReadArticle?: (data: InsightCardData) => void;
  /** Set to false to hide the category pill (e.g. Important Updates page) */
  showCategory?: boolean;
  /** Set to false to hide the OEMs row (e.g. Important Updates page) */
  showOems?: boolean;
  showCopyLink?: boolean;
}

const InsightCard: React.FC<InsightCardProps> = ({
  data,
  onFlag,
  onCopyLink,
  onReadArticle,
  showCategory = true,
  showOems = true,
  showCopyLink = true,
}) => {
  const {
    category = "EV Eco",
    date,
    title,
    description,
    impactLabel = "TATA IMPACT",
    impact,
    oems = [],
    articleUrl,
    flagged = false,
  } = data;

  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    if (articleUrl) {
      try {
        await navigator.clipboard.writeText(articleUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (error) {
        console.error("Unable to copy link", error);
      }
    }
    onCopyLink?.(data);
  };

  const handleReadArticle = () => {
    onReadArticle?.(data);
    if (articleUrl && articleUrl !== "#") {
      window.open(articleUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleSendMail = () => {
    shareArticleViaOutlookWeb(data);
  };

  return (
    <article className="w-full bg-white border border-slate-300 rounded-xl px-5 pt-3 pb-2 shadow-sm transition-all duration-200 hover:shadow-md">
  {showCategory ? (
    <>
      {/* Top row: category pill (left) + date (right) */}
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center rounded-full border border-slate-700 bg-white px-3 py-1 text-[11px] font-medium leading-none text-slate-700">
          {category ? category : "No Category"}
        </span>

        {date && (
          <span className="shrink-0 rounded-md border border-slate-700 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700">
            {date}
          </span>
        )}
      </div>

      <h3 className="mt-4 max-w-5xl text-[19px] font-bold leading-[1.25] tracking-[-0.01em] text-[#173d70]">
        {title}
      </h3>
    </>
  ) : (
    // No category: title and date share one row, title wraps and pushes the date down with it if needed
    <div className="flex items-start justify-between gap-3">
      <h3 className="max-w-5xl text-[19px] font-bold leading-[1.25] tracking-[-0.01em] text-[#173d70]">
        {title}
      </h3>

      {date && (
        <span className="shrink-0 mt-0.5 rounded-md border border-slate-700 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700">
          {date}
        </span>
      )}
    </div>
  )}

      {description && (
        <p className="mt-2 max-w-6xl text-[14px] leading-[1.45] text-slate-600">
          <span className="font-medium text-slate-700">Brief:</span> {description}
        </p>
      )}

      <div className="my-4 h-px bg-slate-200" />

      <section>
        <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#d65b4a]">
          {impactLabel}
        </div>

        {impact && (
          <p className="mt-2 text-[14px] leading-[1.45] text-slate-700">
            {impact}
          </p>
        )}
      </section>

      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      {showOems && (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[9px] font-medium text-slate-900">OEMs:</span>

          {oems.length > 0 ? (
            oems.map((oem) => (
              <span key={oem} className="inline-flex shrink-0 items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[9px] font-medium text-slate-500">
                {oem}
              </span>
            ))
          ) : (
            <span className="text-[9px] font-medium text-slate-400">No competitor available</span>
          )}
        </div>
      )}

        <div className={`flex flex-wrap items-center gap-1.5 justify-end ${showOems ? "" : "w-full"}`}>
          <button
            type="button"
            onClick={() => onFlag?.(data)}
            className={`inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[10px] font-semibold transition-colors ${flagged
              ? "border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
          >
            {flagged ? <Check className="h-3 w-3" /> : <Flag className="h-3 w-3" />}
            {flagged ? "Flagged" : "Flag"}
          </button>

          {showCopyLink && (
            <button
              type="button"
              onClick={handleCopyLink}
              className={`inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[10px] font-semibold transition-colors ${copied
                ? "border border-emerald-300 bg-emerald-50 text-emerald-700"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? "Copied" : "Copy Link"}</span>
          </button>
          )}

          <button
            type="button"
            onClick={handleSendMail}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[10px] font-semibold text-slate-600 transition-colors hover:bg-slate-50"
          >
            <Mail className="h-3 w-3" />
            <span>Send to Mail</span>
          </button>

          <button
            type="button"
            onClick={handleReadArticle}
            className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#1769e0] px-3 text-[10px] font-semibold text-white shadow-sm transition-all hover:bg-[#1258c0] hover:shadow"
          >
            <span>Read Full Article</span>
            <ExternalLink className="h-3 w-3" />
          </button>
        </div>
      </div>
    </article>
  );
};

export default InsightCard;
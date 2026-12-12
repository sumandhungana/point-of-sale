import { InvoiceModalData } from '../components/InvoiceModal';
import { ReportModalData } from '../components/ReportPdfModal';
import {
    formatSystemCurrency,
    formatSystemNumber,
    formatSystemDate,
    getSystemCurrencySymbol
} from '@/features/services/appSettingService';
import {
    BillPrintSettings,
    getCachedBillPrintSettings,
} from '@/features/services/billPrintSettingService';

export const printHtmlContent = (
    htmlContent: string,
    title: string = 'Invoice',
    overrideSettings?: BillPrintSettings
) => {
    const bp = overrideSettings || getCachedBillPrintSettings();
    const paperSize = (bp.paperSize || 'a4').toLowerCase();
    const isThermalSize = paperSize === '80mm' || paperSize === '58mm';
    const orientation = isThermalSize ? 'portrait' : (bp.orientation || 'portrait');
    const pageCssSize = isThermalSize ? `${paperSize} auto` : `${paperSize.toUpperCase()} ${orientation}`;
    const pageMargin = isThermalSize ? '4mm' : '12mm 15mm';
    const baseBodyFont =
        bp.invoiceTextSize === 'small' ? '11.5px' : bp.invoiceTextSize === 'large' ? '14.5px' : '13px';
    const companyHeadingSize =
        bp.companyTextSize === 'small' ? '18px' : bp.companyTextSize === 'large' ? '26px' : '22px';

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.title = title;
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    doc.open();
    doc.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <title>${title}</title>
            <style>
                @page {
                    size: ${pageCssSize};
                    margin: ${pageMargin};
                }
                * {
                    box-sizing: border-box;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                }
                body {
                    margin: 0;
                    padding: 0;
                    background: #ffffff !important;
                    color: #1e293b;
                    font-family: ${isThermalSize ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' : '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'};
                    font-size: ${baseBodyFont};
                }
                .invoice-paper-header {
                    display: flex;
                    flex-direction: ${isThermalSize ? 'column' : 'row'};
                    justify-content: space-between;
                    align-items: ${isThermalSize ? 'center' : 'flex-start'};
                    text-align: ${isThermalSize ? 'center' : 'left'};
                    border-bottom: ${isThermalSize ? '1px dashed #64748b' : '2px solid #0f172a'};
                    padding-bottom: ${isThermalSize ? '10px' : '16px'};
                    margin-bottom: ${isThermalSize ? '12px' : '20px'};
                    gap: 8px;
                }
                .invoice-brand h1 {
                    font-size: ${companyHeadingSize};
                    font-weight: 800;
                    color: #0b192c;
                    margin: 0;
                }
                .invoice-brand p {
                    font-size: 12px;
                    color: #64748b;
                    margin: 3px 0 0 0;
                }
                .invoice-type-banner {
                    text-align: ${isThermalSize ? 'center' : 'right'};
                }
                .invoice-type-banner h2 {
                    font-size: 20px;
                    font-weight: 800;
                    color: #021861;
                    margin: 0;
                }
                .invoice-type-banner .num {
                    font-size: 13px;
                    font-weight: 700;
                    color: #255dce;
                    margin-top: 4px;
                }
                .invoice-meta-grid {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 16px;
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 6px;
                    padding: 14px 18px;
                    margin-bottom: 20px;
                }
                .invoice-party-col h4 {
                    font-size: 11px;
                    font-weight: 700;
                    text-transform: uppercase;
                    color: #64748b;
                    margin: 0 0 6px 0;
                }
                .invoice-party-name {
                    font-size: 15px;
                    font-weight: 700;
                    color: #0f172a;
                    margin-bottom: 4px;
                }
                .invoice-party-detail {
                    font-size: 12px;
                    color: #475569;
                    margin: 2px 0;
                }
                .invoice-dates-col {
                    display: flex;
                    flex-direction: column;
                    gap: 5px;
                    text-align: right;
                }
                .invoice-info-row {
                    display: flex;
                    justify-content: flex-end;
                    gap: 10px;
                    font-size: 12px;
                }
                .invoice-info-label {
                    color: #64748b;
                }
                .invoice-info-val {
                    color: #0f172a;
                    font-weight: 700;
                }
                .badge-paid {
                    background: #dcfce7;
                    color: #15803d;
                    padding: 1px 6px;
                    border-radius: 4px;
                    font-size: 10px;
                    font-weight: 700;
                }
                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-bottom: 20px;
                }
                th {
                    background: #0f172a;
                    color: #ffffff;
                    font-size: 11px;
                    text-transform: uppercase;
                    padding: 9px 10px;
                    text-align: left;
                }
                td {
                    padding: 10px;
                    font-size: 12px;
                    border-bottom: 1px solid #e2e8f0;
                }
                tbody tr:nth-child(even) {
                    background: #f8fafc;
                }
                .text-end { text-align: right; }
                .text-center { text-align: center; }
                .fw-bold { font-weight: 700; }
                .invoice-bottom-grid {
                    display: grid;
                    grid-template-columns: 1.2fr 1fr;
                    gap: 20px;
                    margin-bottom: 24px;
                }
                .notes-box {
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 6px;
                    padding: 12px 14px;
                    font-size: 11px;
                    color: #475569;
                    line-height: 1.5;
                }
                .notes-box h5 {
                    margin: 0 0 4px 0;
                    font-size: 11px;
                    text-transform: uppercase;
                    color: #64748b;
                }
                .totals-box {
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                }
                .total-line {
                    display: flex;
                    justify-content: space-between;
                    font-size: 12px;
                    color: #475569;
                }
                .total-line.grand {
                    border-top: 2px solid #0f172a;
                    padding-top: 8px;
                    margin-top: 4px;
                    font-size: 16px;
                    font-weight: 800;
                    color: #0b192c;
                }
                .total-line.grand .val {
                    color: #255dce;
                }
                .signatures {
                    display: flex;
                    justify-content: space-between;
                    margin-top: 35px;
                    padding-top: 12px;
                    border-top: 1px dashed #cbd5e1;
                }
                .sig-box {
                    text-align: center;
                    width: 160px;
                }
                .sig-line {
                    border-bottom: 1px solid #94a3b8;
                    height: 30px;
                    margin-bottom: 4px;
                }
                .sig-title {
                    font-size: 11px;
                    color: #64748b;
                    font-weight: 600;
                    text-transform: uppercase;
                }
                .report-kpis {
                    display: flex;
                    justify-content: space-between;
                    background: #f1f5f9;
                    border: 1px solid #e2e8f0;
                    border-radius: 6px;
                    padding: 12px 16px;
                    margin-bottom: 20px;
                }
                .report-kpi {
                    display: flex;
                    flex-direction: column;
                }
                .report-kpi span:first-child {
                    font-size: 10px;
                    font-weight: 700;
                    text-transform: uppercase;
                    color: #64748b;
                }
                .report-kpi span:last-child {
                    font-size: 15px;
                    font-weight: 800;
                    color: #0f172a;
                }
                .disclaimer {
                    text-align: center;
                    font-size: 10px;
                    color: #94a3b8;
                    margin-top: 20px;
                }
            </style>
        </head>
        <body>
            ${htmlContent}
        </body>
        </html>
    `);
    doc.close();

    setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
            if (document.body.contains(iframe)) {
                document.body.removeChild(iframe);
            }
        }, 2000);
    }, 250);
};

export const printInvoiceDirectly = (data: InvoiceModalData, overrideSettings?: BillPrintSettings) => {
    const bp = overrideSettings || getCachedBillPrintSettings();
    const fallbackCompany =
        localStorage.getItem('organizationName') ||
        localStorage.getItem('companyName') ||
        'Point of Sale Store';
    const companyName = bp.companyName || fallbackCompany;

    const isPurchase = data.type === 'PURCHASE';
    const isThermal =
        bp.printerType === 'THERMAL' ||
        bp.activeTemplate === 'THERMAL' ||
        bp.paperSize === '80mm' ||
        bp.paperSize === '58mm';

    const billHeading = isPurchase
        ? 'PURCHASE INVOICE'
        : bp.activeTemplate === 'THERMAL'
        ? (bp.thermalBill || 'THERMAL RECEIPT').toUpperCase()
        : bp.activeTemplate === 'BASIC'
        ? (bp.basicBill || 'STANDARD BILL').toUpperCase()
        : (bp.premiumBill || 'TAX INVOICE').toUpperCase();

    const formattedDate = data.date
        ? new Date(data.date).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
          })
        : new Date().toLocaleDateString();

    const showTax = bp.showTaxBreakdown !== false;

    const rowsHtml = data.items
        .map((item, idx) => {
            const hasTax = (item.taxPercentage || 0) > 0 || (item.vatPercentage || 0) > 0;
            const totalTax = (Number(item.taxPercentage) || 0) + (Number(item.vatPercentage) || 0);

            return `
                <tr>
                    <td class="text-center">${idx + 1}</td>
                    <td>
                        <div class="fw-bold">${item.name}</div>
                        <div style="font-size: 11px; color: #64748b;">${item.category || 'General'}</div>
                    </td>
                    <td class="text-center">${item.quantity}</td>
                    <td class="text-end">${formatSystemNumber(item.unitPrice || 0, 2)}</td>
                    ${showTax ? `<td class="text-center">${hasTax ? totalTax + '%' : '-'}</td>` : ''}
                    <td class="text-end fw-bold">${formatSystemNumber(item.totalAmount || 0, 2)}</td>
                </tr>
            `;
        })
        .join('');

    const headerContactParts: string[] = [];
    if (bp.showAddress && bp.address) headerContactParts.push(bp.address);
    if (bp.showPhone && bp.phone) headerContactParts.push(`Ph: ${bp.phone}`);
    if (bp.showEmail && bp.email) headerContactParts.push(bp.email);
    if (bp.showPanVat && bp.panVat) headerContactParts.push(`PAN/VAT: ${bp.panVat}`);

    const customHeaderNotes = isThermal
        ? [bp.thermalPrinterField1, bp.thermalPrinterField3].filter(Boolean)
        : [bp.regularPrinterField1, bp.regularPrinterField2].filter(Boolean);

    const termsLines = (bp.termsAndConditions || '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => `<div>${line}</div>`)
        .join('');

    const html = `
        <div class="invoice-paper-header">
            <div class="invoice-brand">
                ${bp.showCompanyLogo && bp.companyLogo ? `<img src="${bp.companyLogo}" alt="${companyName}" style="max-height:48px;margin-bottom:6px;object-fit:contain;" />` : ''}
                ${bp.showCompanyName !== false ? `<h1>${companyName}</h1>` : ''}
                ${headerContactParts.length > 0 ? `<p>${headerContactParts.join(' &nbsp;|&nbsp; ')}</p>` : '<p>Point of Sale &amp; Inventory Billing System</p>'}
                ${customHeaderNotes.map((n) => `<p>${n}</p>`).join('')}
            </div>
            <div class="invoice-type-banner">
                <h2>${billHeading}</h2>
                <div class="num">#${data.invoiceNumber || 'N/A'}</div>
            </div>
        </div>

        <div class="invoice-meta-grid" ${isThermal ? 'style="grid-template-columns:1fr;padding:8px 10px;"' : ''}>
            ${bp.showCustomerDetails !== false ? `
            <div class="invoice-party-col">
                <h4>${isPurchase ? 'Vendor / Supplier Information' : 'Customer Information'}</h4>
                <div class="invoice-party-name">${data.partyName || (isPurchase ? 'Standard Vendor' : 'Walk-in Customer')}</div>
                <div class="invoice-party-detail">Type: ${data.partyType || (isPurchase ? 'Vendor' : 'Direct Buyer')}</div>
                ${data.remarks ? `<div class="invoice-party-detail">Notes: ${data.remarks}</div>` : ''}
            </div>` : '<div></div>'}
            <div class="invoice-dates-col">
                <div class="invoice-info-row">
                    <span class="invoice-info-label">Invoice Date:</span>
                    <span class="invoice-info-val">${formattedDate}</span>
                </div>
                ${bp.showPaymentMode !== false ? `
                <div class="invoice-info-row">
                    <span class="invoice-info-label">Payment Mode:</span>
                    <span class="invoice-info-val" style="text-transform: uppercase;">${data.paymentMode || 'CASH'}</span>
                </div>` : ''}
                <div class="invoice-info-row">
                    <span class="invoice-info-label">Payment Status:</span>
                    <span class="badge-paid">PAID / SETTLED</span>
                </div>
                ${data.createdBy ? `
                <div class="invoice-info-row">
                    <span class="invoice-info-label">Issued By:</span>
                    <span class="invoice-info-val">${data.createdBy}</span>
                </div>` : ''}
            </div>
        </div>

        <table>
            <thead>
                <tr>
                    <th style="width: 35px;" class="text-center">#</th>
                    <th>Description</th>
                    <th style="width: 60px;" class="text-center">Qty</th>
                    <th style="width: 100px;" class="text-end">Rate (Rs.)</th>
                    ${showTax ? '<th style="width: 70px;" class="text-center">Tax %</th>' : ''}
                    <th style="width: 110px;" class="text-end">Amount (Rs.)</th>
                </tr>
            </thead>
            <tbody>
                ${rowsHtml}
            </tbody>
        </table>

        <div class="invoice-bottom-grid" ${isThermal ? 'style="grid-template-columns:1fr;"' : ''}>
            ${bp.showTermsAndConditions !== false && termsLines ? `
            <div class="notes-box">
                <h5>Terms &amp; Conditions</h5>
                ${termsLines}
            </div>` : '<div></div>'}
            <div class="totals-box">
                <div class="total-line">
                    <span>Subtotal:</span>
                    <span>${formatSystemCurrency(data.subtotal || data.grandTotal)}</span>
                </div>
                ${showTax && (data.taxTotal || 0) > 0 ? `
                <div class="total-line">
                    <span>Applicable Tax &amp; VAT:</span>
                    <span>${formatSystemCurrency(data.taxTotal || 0)}</span>
                </div>` : ''}
                <div class="total-line grand">
                    <span>Grand Total:</span>
                    <span class="val">${formatSystemCurrency(data.grandTotal || 0)}</span>
                </div>
            </div>
        </div>

        ${bp.showAuthorizedSignature !== false ? `
        <div class="signatures">
            <div class="sig-box">
                <div class="sig-line"></div>
                <div class="sig-title">${bp.changeSignature || (isPurchase ? 'Vendor Signature' : 'Customer Signature')}</div>
            </div>
            <div class="sig-box">
                <div class="sig-line"></div>
                <div class="sig-title">${bp.authorizedSignatureText || 'Authorized Signatory'}</div>
            </div>
        </div>` : ''}

        <div class="disclaimer">
            ${(isThermal ? bp.thermalPrinterField2 : bp.regularPrinterField3) || bp.footerDisclaimer || 'System Generated Document'} | Date: ${formatSystemDate(new Date())}
        </div>
    `;

    printHtmlContent(html, `${isPurchase ? 'Purchase_Invoice' : 'Sales_Invoice'}_${data.invoiceNumber || 'bill'}`, bp);
};

export const printReportDirectly = (data: ReportModalData) => {
    const companyName =
        localStorage.getItem('organizationName') ||
        localStorage.getItem('companyName') ||
        'Point of Sale Store';

    const isPurchase = data.reportType === 'PURCHASE';
    const avg = data.totalCount > 0 ? data.totalAmount / data.totalCount : 0;
    const currSymbol = getSystemCurrencySymbol();

    const rowsHtml = data.rows
        .map(
            (row, idx) => `
            <tr>
                <td class="text-center">${idx + 1}</td>
                <td class="fw-bold" style="color: #255dce;">${row.number}</td>
                <td>${row.date ? formatSystemDate(row.date) : 'N/A'}</td>
                <td>${row.party}</td>
                <td>${row.itemsSummary}</td>
                <td>${row.paymentMode}</td>
                <td class="text-end fw-bold">${formatSystemCurrency(row.amount)}</td>
            </tr>
        `
        )
        .join('');

    const html = `
        <div class="invoice-paper-header">
            <div class="invoice-brand">
                <h1>${companyName}</h1>
                <p>Executive Financial & Inventory Statements</p>
            </div>
            <div class="invoice-type-banner">
                <h2>${data.title}</h2>
                <div class="num">Date: ${formatSystemDate(new Date())}</div>
            </div>
        </div>

        <div class="report-kpis">
            <div class="report-kpi">
                <span>${isPurchase ? 'Total Purchase Spend' : 'Total Sales Revenue'}</span>
                <span style="color: #255dce;">${formatSystemCurrency(data.totalAmount)}</span>
            </div>
            <div class="report-kpi">
                <span>Total Transactions</span>
                <span>${data.totalCount} Bills</span>
            </div>
            <div class="report-kpi">
                <span>Average Bill Size</span>
                <span>${formatSystemCurrency(avg)}</span>
            </div>
        </div>

        <table>
            <thead>
                <tr>
                    <th style="width: 35px;" class="text-center">#</th>
                    <th style="width: 130px;">Bill #</th>
                    <th style="width: 90px;">Date</th>
                    <th style="width: 140px;">${isPurchase ? 'Vendor' : 'Customer'}</th>
                    <th>Details / Items</th>
                    <th style="width: 90px;">Mode</th>
                    <th style="width: 120px;" class="text-end">Amount (${currSymbol})</th>
                </tr>
            </thead>
            <tbody>
                ${rowsHtml}
            </tbody>
        </table>

        <div class="total-line grand" style="background: #f8fafc; padding: 10px 14px; border-radius: 6px;">
            <span>Grand Total Summary:</span>
            <span class="val">${formatSystemCurrency(data.totalAmount)}</span>
        </div>

        <div class="disclaimer">
            Official Statement Report | Generated by ${companyName} POS Core | ${formatSystemDate(new Date())}
        </div>
    `;

    printHtmlContent(html, `${isPurchase ? 'Purchase_Report' : 'Sales_Report'}_${new Date().toISOString().split('T')[0]}`);
};

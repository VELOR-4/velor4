/* VELOR4 invoices (shared by the shop and seller.html).
   customer(order, items, biz) -> Flipkart-style Tax Invoice for the customer
   seller(docs, kind, biz, sig) -> kind "both" = shipping label + tax invoice on one A4 page,
                                   "label" = 4x6 label only, "invoice" = seller copy of tax invoice
   order = {no,t,name,phone,address,pincode,total,method:"cod"|"online",tn,courier}
   item  = {n,sz,q,pr,sku,hsn,gr,cat}   (pr = unit price, GST included)                          */
(function () {
  var E = window.VELOR4_EXTRA || {};
  var DEF = { name: "VELORA", brand: "VELOR4", site: "velor4.online",
    addr: "Rudra Apartment, Dongri Pada, Near ARC Transport, Sativali Naka, Vasai East, Palghar, Maharashtra - 401208",
    email: "support@velor4.online", phone: "8788122692", gstin: "27ICGPP3746G1Z7", signer: "" };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var n2 = function (n) { return (+n || 0).toFixed(2); };
  var p2 = function (n) { return String(n).padStart(2, "0"); };
  var dmy = function (t) { var d = new Date(t); return p2(d.getDate()) + "-" + p2(d.getMonth() + 1) + "-" + d.getFullYear(); };
  var dmyT = function (t) { var d = new Date(t), h = d.getHours(), ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return dmy(t) + ", " + p2(h) + ":" + p2(d.getMinutes()) + " " + ap; };
  var dm = function (t) { var d = new Date(t); return p2(d.getDate()) + " - " + p2(d.getMonth() + 1); };
  var slab = function (h, p) { h = String(h || ""); return /^(61|62)/.test(h) || (/^64/.test(h) && !/^6406/.test(h)) ? (p <= 2500 ? 5 : 18) : null; };
  var mkBiz = function (b) { b = Object.assign({}, DEF, E.BIZ || {}, b || {}); b.pan = b.pan || String(b.gstin || "").slice(2, 12); return b; };

  /* ---- tax maths: prices already include GST ---- */
  function calc(o, items, biz) {
    var n3 = +String(o.pincode || "").slice(0, 3), intra = n3 >= 400 && n3 <= 445 && n3 !== 403;
    var sub = items.reduce(function (a, i) { return a + (+i.pr || 0) * i.q; }, 0);
    var known = items.length > 0 && items.every(function (i) { return +i.pr > 0; });
    var fee = known && sub < 499 ? 40 : 0, disc = known ? Math.max(0, sub + fee - (+o.total || 0)) : 0;
    var rows = items.map(function (i) {
      var gross = (+i.pr || 0) * i.q, dsc = known && sub ? disc * gross / sub : 0, tot = gross - dsc;
      var r = i.gr != null && !isNaN(i.gr) ? +i.gr : slab(i.hsn, i.pr);
      if (r == null) { var c = (biz.rates || {})[i.cat]; if (c && !isNaN(parseFloat(c.r))) r = parseFloat(c.r); }
      var has = r != null && !isNaN(r), taxable = has ? tot / (1 + r / 100) : tot;
      return { n: i.n, sz: i.sz, q: i.q, sku: i.sku, hsn: i.hsn, gross: gross, dsc: dsc, tot: tot, r: has ? r : null, taxable: taxable, tax: tot - taxable };
    });
    if (fee) rows.push({ n: "Delivery charges", q: 1, gross: fee, dsc: 0, tot: fee, r: 18, taxable: fee / 1.18, tax: fee - fee / 1.18, fee: true });
    var T = rows.reduce(function (a, r) { a.gross += r.gross; a.dsc += r.dsc; a.taxable += r.taxable; a.tax += r.tax; a.tot += r.tot; return a; }, { gross: 0, dsc: 0, taxable: 0, tax: 0, tot: 0 });
    return { rows: rows, T: T, intra: intra, known: known, grand: +o.total || 0, qty: items.reduce(function (a, i) { return a + i.q; }, 0) };
  }
  var taxHead = function (intra) { return intra ? "<th>SGST/UTGST ₹</th><th>CGST ₹</th>" : "<th>IGST ₹</th>"; };
  var taxCells = function (x, intra, show) { var h = x.tax / 2; return !show ? (intra ? "<td>–</td><td>–</td>" : "<td>–</td>") : intra ? "<td>" + n2(h) + "</td><td>" + n2(h) + "</td>" : "<td>" + n2(x.tax) + "</td>"; };
  var rateTxt = function (r, intra) { return r == null ? "" : intra ? "SGST/UTGST: " + r / 2 + " %<br>CGST: " + r / 2 + " %" : "IGST: " + r + " %"; };
  var nm = function (i) { return esc(i.n) + (i.sz ? " (" + esc(i.sz) + ")" : ""); };
  var bc = function (v) { return '<svg class="bc" data-v="' + esc(v) + '"></svg>'; };

  function show(title, css, body, size) {
    var w = window.open("", "_blank"); if (!w) return false;
    w.document.write('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + "</title><style>" + css + "@page{size:" + size + ";margin:0}</style><body>" + body +
      '<script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"><\/script><script>try{document.querySelectorAll("svg.bc").forEach(function(s){JsBarcode(s,s.getAttribute("data-v"),{format:"CODE128",displayValue:false,height:46,margin:0,width:1.6})})}catch(e){}setTimeout(function(){print()},300)<\/script>');
    w.document.close(); return true;
  }
  var BASE = "*{box-sizing:border-box}body{margin:0;font:12px/1.4 Arial,Helvetica,sans-serif;color:#111}table{border-collapse:collapse;width:100%}svg.bc{max-width:100%;height:46px;display:block}.pg{page-break-after:always}.pg:last-child{page-break-after:auto}";

  /* ---------- customer invoice (Flipkart style) ---------- */
  function customer(o, items, biz) {
    biz = mkBiz(biz); var c = calc(o, items, biz), d = dmy(o.t), inv = "INV-" + o.no;
    var css = BASE + ".iv{padding:14mm 12mm;min-height:297mm;display:flex;flex-direction:column}h1{text-align:center;font-size:18px;margin:0 0 8px}.box{border-top:1px solid #000;border-bottom:1px solid #000;padding:8px 0;display:grid;grid-template-columns:1.1fr 1.3fr 1.3fr 1fr;gap:12px;margin-top:8px}.inv{border:1px dashed #555;padding:5px 8px;float:right;font-size:12px}small{color:#555}th{text-align:right;padding:6px 4px;border-bottom:1px solid #000;font-size:11px}th:nth-child(-n+2){text-align:left}td{padding:8px 4px;text-align:right;vertical-align:top}td:nth-child(-n+2){text-align:left}tr.t td{font-weight:700;border-top:1px solid #000;border-bottom:1px solid #000}.gt{text-align:right;font-size:18px;margin:18px 0}.ft{margin-top:auto;padding-top:24px;font-size:10.5px;color:#333}";
    var pay = o.method == "cod" ? "Cash on delivery" : "Paid online";
    var rows = c.rows.map(function (r) {
      return "<tr><td>" + (r.fee ? "Service" : "SKU: " + esc(r.sku || "-") + "<br>HSN/SAC: " + esc(r.hsn || "-")) + "</td><td><b>" + (r.fee ? esc(r.n) : nm(r)) + "</b><br><small>" + rateTxt(r.r, c.intra) + "</small></td><td>" + r.q + "</td><td>" + n2(r.gross) + "</td><td>" + (r.dsc ? "-" + n2(r.dsc) : "0.00") + "</td><td>" + n2(r.taxable) + "</td>" + taxCells(r, c.intra, r.r != null) + "<td>" + n2(r.tot) + "</td></tr>";
    }).join("");
    var half = c.T.tax / 2, tt = "<tr class='t'><td></td><td style='text-align:right'>Total</td><td>" + c.qty + "</td><td>" + n2(c.T.gross) + "</td><td>-" + n2(c.T.dsc) + "</td><td>" + n2(c.T.taxable) + "</td>" + (c.intra ? "<td>" + n2(half) + "</td><td>" + n2(half) + "</td>" : "<td>" + n2(c.T.tax) + "</td>") + "<td>" + n2(c.T.tot) + "</td></tr>";
    var addr = esc(o.name) + "<br>" + esc(o.address) + "<br>PIN " + esc(o.pincode) + (o.phone ? "<br>Phone: " + esc(o.phone) : "");
    var body = '<section class="iv"><h1>Tax Invoice</h1><div class="inv"><b>Invoice Number</b> # ' + esc(inv) + '</div><div><b>Sold By: ' + esc(biz.name) + "</b>" + (biz.brand ? " (" + esc(biz.brand) + ")" : "") + "<br><i>Ship-from Address: " + esc(biz.addr) + "</i><br><b>GSTIN</b> - " + esc(biz.gstin) + "</div>" +
      '<div class="box"><div><b>Order ID:</b><br><b>' + esc(o.no) + "</b><p><b>Order Date:</b> " + d + "<br><b>Invoice Date:</b> " + d + "<br><b>PAN:</b> " + esc(biz.pan) + "</p></div><div><b>Bill To</b><br>" + addr + "</div><div><b>Ship To</b><br>" + addr + '</div><div style="font-style:italic;text-align:right;font-size:11px">*Keep this invoice and manufacturer box for warranty purposes.</div></div>' +
      '<p style="margin:10px 0 2px">Total items: ' + c.qty + "</p><table><tr><th>Product</th><th>Title</th><th>Qty</th><th>Gross Amount ₹</th><th>Discount ₹</th><th>Taxable Value ₹</th>" + taxHead(c.intra) + "<th>Total ₹</th></tr>" + rows + tt + "</table>" +
      '<div class="gt">Grand Total &nbsp; <b>₹ ' + n2(c.grand) + "</b><br><small style='font-size:11px'>" + pay + "</small></div>" +
      (c.rows.some(function (r) { return !r.fee && r.r == null; }) ? "<small>GST rate is not set for some items, so tax is not split for them.</small>" : "") +
      '<div style="margin-top:30px;text-align:right">For <b>' + esc(biz.name) + '</b><br><small>This is a computer generated invoice. No signature required.</small></div>' +
      '<div class="ft"><b>Returns Policy:</b> You can return an item within 7 days of delivery, in its original condition with the original packing and this invoice. Terms and conditions apply. Details: https://' + esc(biz.site) + "/returns.html<br>Regd. office: " + esc(biz.name) + ", " + esc(biz.addr) + "<br>Contact " + esc(biz.brand || biz.name) + ": " + esc(biz.phone) + " || https://" + esc(biz.site) + '/contact.html<div style="text-align:right"><b>E. &amp; O.E.</b></div></div></section>';
    return show("Invoice " + o.no, css, body, "A4");
  }

  /* ---------- seller: label + invoice (Flipkart style) ---------- */
  function label(o, items, biz) {
    var cod = o.method == "cod", t = new Date();
    var pr = p2(t.getHours()) + p2(t.getMinutes()) + " hrs, " + p2(t.getDate()) + "/" + p2(t.getMonth() + 1) + "/" + String(t.getFullYear()).slice(2);
    var awb = o.tn || o.no;
    return '<div class="lb"><div class="r1"><b class="std">STD</b><span>' + esc(o.courier || "Courier") + '</span><u>SURFACE</u></div><div class="r2"><span>' + esc(o.no) + "</span><b>" + (cod ? "COD" : "PREPAID") + "</b></div>" +
      (cod ? '<div class="cod">Collect from customer: ₹' + n2(o.total) + "</div>" : "") +
      '<div class="r3"><div class="bcw">' + bc(awb) + "<div><b>" + (o.tn ? "AWB No. " : "Order ") + esc(awb) + '</b></div><div class="dts">HBD: ' + dm(o.t + 2 * 864e5) + "<br>CPD: " + dm(o.t + 5 * 864e5) + '</div></div><div class="ad">Shipping/Customer address:<br><b>Name: ' + esc(o.name) + "</b><br>" + esc(o.address) + "<br><b style='font-size:15px'>PIN: " + esc(o.pincode) + "</b>" + (o.phone ? "<br>Ph: " + esc(o.phone) : "") + "</div></div>" +
      '<div class="sb">Sold By: <b>' + esc(biz.name) + ",</b> " + esc(biz.addr) + "<br>GSTIN: " + esc(biz.gstin) + "</div>" +
      '<table class="sk"><tr><th>SKU ID | Description</th><th>QTY</th></tr>' + items.map(function (i) { return "<tr><td>" + esc(i.sku || "-") + " | " + nm(i) + "</td><td>" + i.q + "</td></tr>"; }).join("") + "</table>" +
      '<div class="r4">' + bc(o.no) + "<b>" + esc(o.no) + '</b></div><div class="pn"><b>Not for resale.</b> <b>Printed at ' + pr + "</b></div></div>";
  }
  function sInvoice(o, items, biz, sig) {
    var c = calc(o, items, biz), d = dmyT(o.t), inv = "INV-" + o.no;
    var rows = c.rows.map(function (r) {
      return "<tr><td style='text-align:left'>" + (r.fee ? "<b>Delivery charges</b>" : nm(r) + "<br>" + esc(r.sku || "")) + "</td><td style='text-align:left'>" + (r.fee ? "" : "HSN: " + esc(r.hsn || "-") + "<br>") + (r.r == null ? "" : (c.intra ? "CGST: " + r.r / 2 + "% | SGST: " + r.r / 2 + "%" : "IGST: " + r.r + "%")) + "</td><td>" + r.q + "</td><td>" + n2(r.gross) + "</td><td>" + (r.dsc ? "-" + n2(r.dsc) : "0") + "</td><td>" + n2(r.taxable) + "</td>" + taxCells(r, c.intra, r.r != null) + "<td>" + n2(r.tot) + "</td></tr>";
    }).join("");
    var a = esc(o.name) + ",<br>" + esc(o.address) + "<br>" + esc(o.pincode) + (o.phone ? "<br>Ph: " + esc(o.phone) : "");
    return '<div class="si"><div class="h"><b style="font-size:15px">Tax Invoice</b><div>Order Id:<br><b>' + esc(o.no) + "</b><br><small>Order Date: " + d + "</small></div><div>Invoice No:<br><b>" + esc(inv) + "</b><br><small>Invoice Date: " + d + "</small></div><div><small>GSTIN: " + esc(biz.gstin) + "<br>PAN: " + esc(biz.pan) + "</small></div></div>" +
      '<div class="g3"><div><b>Sold By</b><br><small>' + esc(biz.name) + ",<br>" + esc(biz.addr) + "<br>GST: " + esc(biz.gstin) + "</small></div><div><b>Billing Address</b><br>" + a + "</div><div><b>Shipping ADDRESS</b><br>" + a + "</div></div>" +
      "<table class='tb'><tr><th style='text-align:left'>Product</th><th style='text-align:left'>Description</th><th>Qty</th><th>Gross Amount</th><th>Discount</th><th>Taxable Value</th>" + taxHead(c.intra).replace(/ ₹/g, "") + "<th>Total</th></tr>" + rows + "</table>" +
      '<div class="tq"><b>TOTAL QTY: ' + c.qty + '</b><span style="text-align:right"><b>TOTAL PRICE: ' + n2(c.grand) + "</b><br><small>All values are in INR · " + (o.method == "cod" ? "Cash on delivery" : "Paid online") + "</small></span></div>" +
      "<small><b>Seller Registered Address:</b> " + esc(biz.name) + ", " + esc(biz.addr) + ".</small>" +
      '<div class="sg"><span><small>E. &amp; O.E.</small></span><span style="text-align:center">Ordered Through<br><b>' + esc(biz.brand || biz.name) + '</b></span><span style="text-align:right">' + (sig ? '<img src="' + sig + '" style="height:60px"><br>' : "<div style='height:50px'></div>") + esc(biz.name) + "<br><small>Authorized Signature" + (biz.signer ? " – " + esc(biz.signer) : "") + "</small></span></div></div>";
  }
  function seller(docs, kind, biz, sig) {
    biz = mkBiz(biz);
    var css = BASE + ".lb{width:100mm;margin:6mm auto 0;border:2px solid #000;font-size:11px}.lb>div,.lb>table{border-bottom:1px solid #000}.r1{display:grid;grid-template-columns:42px 1fr auto;gap:8px;align-items:center}.r1>*{padding:5px 6px}.std{font-size:16px;border-right:1px solid #000}.r2{display:flex;justify-content:space-between;padding:5px 8px;font-size:12px}.r2 b{border:1.5px solid #000;padding:1px 8px}.cod{padding:4px 8px;font-weight:700;font-size:14px;text-align:center}.r3{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px}.ad{font-size:12px}.dts{margin-top:4px;font-size:13px}.sb{padding:5px 8px;font-size:9.5px}.sk th,.sk td{border:1px solid #000;padding:3px 6px;text-align:left;font-size:10.5px}.sk th:last-child,.sk td:last-child{width:34px;text-align:center}.sk{border-collapse:collapse}.r4{padding:6px 8px;display:flex;gap:10px;align-items:center}.r4 svg{flex:1}.pn{padding:3px 8px;display:flex;justify-content:space-between;font-size:10px;border:0!important}" +
      ".cut{border-top:2px dashed #000;margin:8mm 6mm 0}.si{padding:6mm 10mm}.si .h{display:grid;grid-template-columns:auto 1.3fr 1.3fr 1fr;gap:14px;align-items:start}.g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px;margin:10px 0}.tb{border:1px solid #000;margin:6px 0}.tb th,.tb td{border:1px solid #999;padding:5px 4px;text-align:right;font-size:10px}.tq{display:flex;justify-content:space-between;margin:6px 0 10px}.sg{display:grid;grid-template-columns:1fr 1fr 1fr;margin-top:18px;align-items:end}small{color:#444}" +
      ".lone{padding:0}.solo .si{padding:12mm}";
    var pages = docs.map(function (d) {
      if (kind == "label") return '<div class="pg">' + label(d.o, d.items, biz) + "</div>";
      if (kind == "invoice") return '<div class="pg solo">' + sInvoice(d.o, d.items, biz, sig) + "</div>";
      return '<div class="pg">' + label(d.o, d.items, biz) + '<div class="cut"></div>' + sInvoice(d.o, d.items, biz, sig) + "</div>";
    }).join("");
    return show(kind == "label" ? "Labels" : kind == "invoice" ? "Invoices" : "Label + invoice", css, pages, kind == "label" ? "100mm 150mm" : "A4");
  }
  window.V4INV = { customer: customer, seller: seller };
})();

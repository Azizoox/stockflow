import type { Product } from "@/types";
import type { CellObject } from "xlsx-js-style";

const headers = ["اسم المنتج", "رمز المنتج", "التصنيف", "سعر الشراء", "سعر البيع", "الكمية"];
const border = { bottom: { color: { rgb: "E2E8F0" }, style: "thin" as const } };

export async function downloadProductsExcel(products: Product[], filename: string) {
  const XLSX = await import("xlsx-js-style");
  const rows = products.map((product) => [
    product.name,
    product.sku,
    product.category_name ?? "",
    product.purchase_price,
    product.selling_price,
    product.quantity,
  ]);
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const workbook = XLSX.utils.book_new();

  worksheet["!cols"] = [
    { wch: 30 },
    { wch: 18 },
    { wch: 22 },
    { wch: 18 },
    { wch: 18 },
    { wch: 12 },
  ];
  worksheet["!rows"] = [{ hpt: 30 }, ...products.map(() => ({ hpt: 24 }))];
  worksheet["!autofilter"] = { ref: `A1:F${products.length + 1}` };

  for (let column = 0; column < headers.length; column += 1) {
    const address = XLSX.utils.encode_cell({ r: 0, c: column });
    const cell = worksheet[address] as CellObject;
    cell.s = {
      fill: { fgColor: { rgb: "17365D" } },
      font: { bold: true, color: { rgb: "FFFFFF" }, name: "Arial", sz: 11 },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border,
    };
  }

  for (let row = 0; row < products.length; row += 1) {
    const excelRow = row + 1;
    const isAlternate = row % 2 === 1;
    for (let column = 0; column < headers.length; column += 1) {
      const address = XLSX.utils.encode_cell({ r: excelRow, c: column });
      const cell = worksheet[address] as CellObject;
      cell.s = {
        fill: { fgColor: { rgb: isAlternate ? "F3F6FA" : "FFFFFF" } },
        font: { color: { rgb: "1F2937" }, name: "Arial", sz: 10 },
        alignment: { horizontal: column >= 3 ? "center" : "right", vertical: "center" },
        border,
      };

      if (column === 3 || column === 4) cell.z = '#,##0.00 "د.م."';
      if (column === 5) cell.z = "#,##0";
    }
  }

  workbook.Props = { Title: "تقرير المنتجات", Subject: "بيانات المنتجات والمخزون" };
  XLSX.utils.book_append_sheet(workbook, worksheet, "المنتجات");
  XLSX.writeFile(workbook, filename, { bookType: "xlsx" });
}

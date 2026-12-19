"use strict";

    function wrapCanvasText(context, text, maxWidth) {
      const source = String(text || "—");
      const tokens = source.split(/(\s+)/).filter(Boolean);
      const lines = [];
      let line = "";
      for (const token of tokens) {
        const candidate = line + token;
        if (line && context.measureText(candidate).width > maxWidth) {
          lines.push(line.trimEnd());
          line = token.trimStart();
        } else {
          line = candidate;
        }
        while (line && context.measureText(line).width > maxWidth) {
          let splitAt = line.length;
          while (splitAt > 1 && context.measureText(line.slice(0, splitAt)).width > maxWidth) {
            splitAt -= 1;
          }
          lines.push(line.slice(0, splitAt));
          line = line.slice(splitAt);
        }
      }
      if (line) {
        lines.push(line);
      }
      return lines;
    }

    async function createPdf(rows, createdAt, headerOverride = null, previewContainer = null) {
      const header = headerOverride || readHeaderValues();
      const details = [
        [t("Označení výrobku"), header.partName],
        [t("Číslo výrobku"), header.articleNumber],
        [t("Číslo výkresu"), header.drawingNumber],
        [t("Revize výkresu"), header.drawingRevision],
        [t("Stav výkresu"), header.drawingStatus],
        [t("Sériové číslo"), header.serialNumber],
        [t("Číslo protokolu"), header.reportNumber],
        [t("Datum vytvoření protokolu"), new Intl.DateTimeFormat(PlanCheckI18n.locale, {
          dateStyle: "long",
          timeStyle: "medium"
        }).format(createdAt)],
        [t("Obsluha"), header.operator],
        [t("Číslo stroje"), header.machineNumber],
        [t("Označení stroje"), header.machineName],
        [t("Měřicí program"), header.program]
      ];
      const dateText = new Intl.DateTimeFormat(PlanCheckI18n.locale, {
        dateStyle: "long",
        timeStyle: "medium"
      }).format(createdAt);
      const pageWidth = 1240;
      const pageHeight = 1754;
      const renderScale = 2;
      const margin = 80;
      const columns = [80, 200, 185, 90, 175, 180, 170];
      const pageBottom = 1640;
      const pages = [];

      // Logo shodné s hlavičkou aplikace: zaoblená dlaždice s kroužkem a zaškrtnutím.
      const drawBrandLogo = (context, x, y, size) => {
        context.save();
        context.fillStyle = "#dceafb";
        context.beginPath();
        context.roundRect(x, y, size, size, size / 3);
        context.fill();
        const iconScale = (size * 25 / 42) / 24;
        context.translate(x + size / 2 - 12 * iconScale, y + size / 2 - 12 * iconScale);
        context.scale(iconScale, iconScale);
        context.strokeStyle = "#245c91";
        context.lineWidth = 2;
        context.lineCap = "round";
        context.lineJoin = "round";
        context.beginPath();
        context.arc(12, 12, 9, 0, Math.PI * 2);
        context.stroke();
        context.stroke(new Path2D("M7.5 12.5l3 3 6-7"));
        context.restore();
      };

      const drawPageHeader = (context, continuation) => {
        context.fillStyle = "#fff";
        context.fillRect(0, 0, pageWidth, pageHeight);
        context.strokeStyle = "#aeb8c2";
        context.lineWidth = 2;
        context.strokeRect(margin, 65, pageWidth - 2 * margin, 145);
        drawBrandLogo(context, margin + 24, 65 + (145 - 86) / 2, 86);
        const brandTextX = margin + 24 + 86 + 18;
        const brandTextWidth = margin + 365 - 14 - brandTextX;
        context.textAlign = "left";
        context.textBaseline = "top";
        context.fillStyle = "#17324d";
        context.font = "bold 38px Arial, sans-serif";
        context.fillText("PlanCheck", brandTextX, 96, brandTextWidth);
        context.fillStyle = "#61798f";
        context.font = "16px Arial, sans-serif";
        context.fillText(t("Kontrola měření a kvality"), brandTextX, 146, brandTextWidth);
        const dividerX = margin + 365;
        context.beginPath();
        context.moveTo(dividerX, 65);
        context.lineTo(dividerX, 210);
        context.stroke();
        const headerCenterX = dividerX + (pageWidth - margin - dividerX) / 2;
        const headerWidth = pageWidth - margin - dividerX - 36;
        context.textAlign = "center";
        const resolveHeader = (text) => (typeof displayPdfHeaderText === "function" ? displayPdfHeaderText(text) : t(text));
        const resolvedTitle = resolveHeader(pdfHeaderTitle);
        const title = continuation && resolvedTitle ? t("{0} – pokračování", resolvedTitle) : resolvedTitle;
        context.fillStyle = "#164b78";
        context.font = "bold 34px Arial, sans-serif";
        if (title) {
          context.fillText(title, headerCenterX, 100, headerWidth);
        }
        context.fillStyle = "#526170";
        context.font = "22px Arial, sans-serif";
        if (pdfHeaderSubtitle) {
          context.fillText(resolveHeader(pdfHeaderSubtitle), headerCenterX, 151, headerWidth);
        }
        context.textAlign = "left";
      };

      const drawTableHeader = (context, y) => {
        const labels = [t("Číslo"), t("Charakteristika"), t("Typ charakteristiky"), t("Třída"), t("Toleranční meze"), t("Naměřeno"), t("Výsledek")];
        let x = margin;
        context.font = "bold 20px Arial, sans-serif";
        context.textBaseline = "top";
        for (const [index, label] of labels.entries()) {
          context.fillStyle = "#245c91";
          context.fillRect(x, y, columns[index], 64);
          context.strokeStyle = "#5783ac";
          context.strokeRect(x, y, columns[index], 64);
          context.fillStyle = "#fff";
          const lines = wrapCanvasText(context, label, columns[index] - 20);
          lines.forEach((line, lineIndex) => context.fillText(line, x + 10, y + 12 + lineIndex * 24));
          x += columns[index];
        }
        return y + 64;
      };

      const createPage = (continuation = false) => {
        const canvas = document.createElement("canvas");
        canvas.width = pageWidth * renderScale;
        canvas.height = pageHeight * renderScale;
        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error(t("Pro vytvoření PDF se nepodařilo připravit stránku."));
        }
        context.scale(renderScale, renderScale);
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        drawPageHeader(context, continuation);
        let y;
        if (!continuation) {
          context.fillStyle = "#164b78";
          context.font = "bold 26px Arial, sans-serif";
          context.fillText(t("Údaje o dílu a měření"), margin, 245);
          const detailsY = 285;
          const cellWidth = (pageWidth - 2 * margin) / 2;
          let cellY = detailsY;
          for (let index = 0; index < details.length; index += 2) {
            context.font = "bold 20px Arial, sans-serif";
            const cellLines = details.slice(index, index + 2).map(([, value]) =>
              wrapCanvasText(context, value, cellWidth - 24).slice(0, 2)
            );
            const cellHeight = 35 + 22 * Math.max(...cellLines.map((lines) => lines.length));
            for (let column = 0; column < 2; column += 1) {
              const [label] = details[index + column];
              const x = margin + column * cellWidth;
              context.fillStyle = "#f7f9fb";
              context.fillRect(x, cellY, cellWidth, cellHeight);
              context.strokeStyle = "#d8e0e8";
              context.strokeRect(x, cellY, cellWidth, cellHeight);
              context.fillStyle = "#526170";
              context.font = "16px Arial, sans-serif";
              context.fillText(label, x + 12, cellY + 6);
              context.fillStyle = "#17212b";
              context.font = "bold 20px Arial, sans-serif";
              cellLines[column].forEach((line, lineIndex) =>
                context.fillText(line, x + 12, cellY + 28 + lineIndex * 22)
              );
            }
            cellY += cellHeight;
          }
          y = cellY + 48;
          context.fillStyle = "#164b78";
          context.font = "bold 26px Arial, sans-serif";
          context.fillText(t("Naměřené hodnoty"), margin, y - 36);
        } else {
          y = 275;
          context.fillStyle = "#164b78";
          context.font = "bold 26px Arial, sans-serif";
          context.fillText(t("Naměřené hodnoty – pokračování"), margin, 235);
        }
        y = drawTableHeader(context, y);
        const page = { canvas, context, y };
        pages.push(page);
        return page;
      };

      let page = createPage();
      const rowData = rows.map((row) => {
        const passes = measurementPasses(row, row.rawValue ?? row.value);
        const binary = row.characteristicType === BINARY_CHARACTERISTIC_TYPE;
        const valueDisplay = binary
          ? (passes === null ? "—" : passes ? "OK" : "NOK")
          : (row.value === "—" || row.value === "" ? "—" : `${row.value} ${row.unit}`);
        return {
          values: [
            row.number,
            row.name,
            displayCharacteristicType(row.characteristicType),
            row.class,
            binary ? "—" : `${row.lowerLimit}–${row.upperLimit} ${row.unit}`,
            valueDisplay,
            passes === null ? "—" : passes ? "OK" : "NOK"
          ],
          passes
        };
      });
      for (const [rowIndex, { values, passes }] of rowData.entries()) {
        page.context.font = "18px Arial, sans-serif";
        const wrappedCells = values.map((value, index) =>
          wrapCanvasText(page.context, value, columns[index] - 20)
        );
        const lineCount = Math.max(...wrappedCells.map((lines) => lines.length));
        const rowHeight = Math.max(54, lineCount * 24 + 18);
        const availableHeight = pageBottom - page.y;
        const continuationCapacity = pageBottom - (265 + 64);
        if (page.y + rowHeight > pageBottom && (rowHeight <= continuationCapacity || availableHeight < 54)) {
          page = createPage(true);
          page.context.font = "18px Arial, sans-serif";
        }
        let lineOffset = 0;
        while (lineOffset < lineCount) {
          const capacity = Math.floor((pageBottom - page.y - 18) / 24);
          if (capacity < 1 || pageBottom - page.y < 54) {
            page = createPage(true);
            continue;
          }
          const segmentLines = Math.min(capacity, lineCount - lineOffset);
          const segmentHeight = Math.max(54, segmentLines * 24 + 18);
          let x = margin;
          for (const [index, lines] of wrappedCells.entries()) {
            page.context.fillStyle = index === 6 && passes !== null
              ? (passes ? "#e8f5ec" : "#fbeaea")
              : (rowIndex % 2 ? "#f7f9fc" : "#fff");
            page.context.fillRect(x, page.y, columns[index], segmentHeight);
            page.context.strokeStyle = "#d8e0e8";
            page.context.strokeRect(x, page.y, columns[index], segmentHeight);
            page.context.fillStyle = index === 6 && passes !== null ? (passes ? "#176b3a" : "#a32121") : "#17212b";
            page.context.font = index === 6 ? "bold 18px Arial, sans-serif" : "18px Arial, sans-serif";
            lines.slice(lineOffset, lineOffset + segmentLines).forEach((line, lineIndex) =>
              page.context.fillText(line, x + 10, page.y + 10 + lineIndex * 24, columns[index] - 20)
            );
            x += columns[index];
          }
          page.y += segmentHeight;
          lineOffset += segmentLines;
        }
      }

      for (const [index, item] of pages.entries()) {
        item.context.fillStyle = "#526170";
        item.context.font = "16px Arial, sans-serif";
        item.context.fillText(t("Protokol vytvořen {0}", dateText), margin, 1680);
        item.context.textAlign = "right";
        item.context.fillText(t("Stránka {0} z {1}", index + 1, pages.length), pageWidth - margin, 1680);
        item.context.textAlign = "left";
      }

      const pageImages = await Promise.all(pages.map(async ({ canvas }) => {
        const image = await new Promise((resolve, reject) => {
          canvas.toBlob((blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error(t("Stránku protokolu se nepodařilo převést do PDF.")));
            }
          }, "image/jpeg", 0.9);
        });
        return { blob: image, bytes: new Uint8Array(await image.arrayBuffer()) };
      }));
      if (previewContainer) {
        displayPdfPreview(previewContainer, pageImages.map(({ blob }) => blob));
      }
      return createPdfBlob(pageImages.map(({ bytes }) => bytes), pageWidth * renderScale, pageHeight * renderScale);
    }

    function displayPdfPreview(container, pageBlobs) {
      for (const url of pdfPreviewUrls.get(container) || []) {
        URL.revokeObjectURL(url);
      }
      const images = pageBlobs.map((blob, index) => {
        const image = document.createElement("img");
        image.className = "pdf-preview-page";
        image.alt = t("Stránka {0} z {1}", index + 1, pageBlobs.length);
        image.src = URL.createObjectURL(blob);
        return image;
      });
      pdfPreviewUrls.set(container, images.map((image) => image.src));
      container.replaceChildren(...images);
    }

    function clearPdfPreview(container) {
      for (const url of pdfPreviewUrls.get(container) || []) {
        URL.revokeObjectURL(url);
      }
      pdfPreviewUrls.delete(container);
      container.replaceChildren();
    }

    function createPdfBlob(images, imageWidth, imageHeight) {
      const encoder = new TextEncoder();
      const chunks = [];
      const offsets = [0];
      let byteLength = 0;
      const append = (bytes) => {
        chunks.push(bytes);
        byteLength += bytes.length;
      };
      const appendText = (text) => append(encoder.encode(text));
      const appendObject = (number, parts) => {
        offsets[number] = byteLength;
        appendText(`${number} 0 obj\n`);
        for (const part of parts) {
          if (typeof part === "string") {
            appendText(part);
          } else {
            append(part);
          }
        }
        appendText("\nendobj\n");
      };
      appendText("%PDF-1.4\n% report\n");
      appendObject(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
      const pageReferences = images.map((_image, index) => `${3 + index * 3} 0 R`).join(" ");
      appendObject(2, [`<< /Type /Pages /Kids [${pageReferences}] /Count ${images.length} >>`]);
      images.forEach((image, index) => {
        const pageObject = 3 + index * 3;
        const imageObject = pageObject + 1;
        const contentObject = pageObject + 2;
        appendObject(pageObject, [
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${imageObject} 0 R >> >> /Contents ${contentObject} 0 R >>`
        ]);
        appendObject(imageObject, [
          `<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`,
          image,
          "\nendstream"
        ]);
        const stream = encoder.encode("q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ");
        appendObject(contentObject, [
          `<< /Length ${stream.length} >>\nstream\n`,
          stream,
          "\nendstream"
        ]);
      });
      const xrefOffset = byteLength;
      appendText(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
      for (let index = 1; index < offsets.length; index += 1) {
        appendText(`${String(offsets[index]).padStart(10, "0")} 00000 n \n`);
      }
      appendText(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
      return new Blob(chunks, { type: "application/pdf" });
    }

    function readHeaderValues() {
      const part = currentPart();
      if (!part) {
        throw new Error(t("Nejprve založte díl v Nastavení."));
      }
      const values = {
        ...part.header,
        partName: part.header.partName || part.name,
        variantName: part.name,
        operator: safeLine(form.elements.operator.value, t("Obsluha")),
        serialNumber: safeLine(form.elements.serialNumber.value, t("Sériové číslo"))
      };
      for (const field of form.elements) {
        if (field.name && Object.hasOwn(values, field.name)) {
          values[field.name] = safeLine(field.value, field.labels?.[0]?.textContent || field.name);
        }
      }
      if (!values.serialNumber) {
        throw new Error(t("Vyplňte sériové číslo."));
      }
      return values;
    }

    function readPdfPreviewData() {
      const part = currentPart();
      if (!part) {
        throw new Error(t("Nejprve založte díl v Nastavení."));
      }
      const header = {
        ...part.header,
        partName: part.header.partName || part.name,
        variantName: part.name,
        operator: form.elements.operator.value.trim() || "—",
        serialNumber: form.elements.serialNumber.value.trim() || "—"
      };
      const rows = part.characteristics.map((definition, offset) => {
        const index = offset + 1;
        const rawValue = (form.elements[`value-${index}`]?.value ?? "").trim().replace(",", ".");
        if (definition.characteristicType === BINARY_CHARACTERISTIC_TYPE) {
          return { ...definition, index, tolerance: "", value: rawValue === "0" || rawValue === "1" ? rawValue : "—", rawValue };
        }
        const parsed = Number(rawValue);
        const validValue = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(rawValue) &&
          Number.isFinite(parsed) && Math.abs(parsed) < 1e15;
        return {
          ...definition,
          index,
          tolerance: `${definition.lowerLimit}–${definition.upperLimit}`,
          value: validValue ? formatDfqDecimal(rawValue) : "—",
          rawValue: validValue ? rawValue : "—"
        };
      });
      return { header, rows };
    }

    let pdfPreviewRequestId = 0;
    let mainPdfPreviewRequestId = 0;

    async function refreshPdfPreview() {
      const requestId = ++pdfPreviewRequestId;
      const previewPages = document.querySelector("#pdf-preview-pages");
      const previewStatus = document.querySelector("#pdf-preview-status");
      previewStatus.className = "hint";
      previewStatus.textContent = t("Náhled se aktualizuje...");
      try {
        const { header, rows } = readPdfPreviewData();
        await createPdf(rows, new Date(), header, previewPages);
        if (requestId !== pdfPreviewRequestId) {
          return;
        }
        previewStatus.className = "hint success";
        previewStatus.textContent = t("Náhled odpovídá aktuálním údajům měření.");
      } catch (error) {
        if (requestId !== pdfPreviewRequestId) {
          return;
        }
        previewStatus.className = "hint error";
        previewStatus.textContent = t("Náhled se nepodařilo vytvořit: {0}", error.message);
      }
    }

    function schedulePdfPreviewRefresh() {
      window.clearTimeout(pdfPreviewRefreshTimer);
      pdfPreviewRefreshTimer = window.setTimeout(() => {
        if (!document.querySelector("#pdf-panel").hidden) {
          refreshPdfPreview();
        }
        if (!document.querySelector("#pdf-preview-modal").hidden) {
          refreshMainPdfPreview();
        }
      }, 250);
    }

    async function refreshMainPdfPreview() {
      const requestId = ++mainPdfPreviewRequestId;
      const previewPages = document.querySelector("#main-pdf-preview-pages");
      const previewStatus = document.querySelector("#main-pdf-preview-status");
      previewStatus.className = "hint";
      previewStatus.textContent = t("Náhled se aktualizuje...");
      try {
        const { header, rows } = readPdfPreviewData();
        await createPdf(rows, new Date(), header, previewPages);
        if (requestId !== mainPdfPreviewRequestId) {
          return;
        }
        previewStatus.className = "hint success";
        previewStatus.textContent = t("Náhled odpovídá aktuálním údajům měření.");
      } catch (error) {
        if (requestId !== mainPdfPreviewRequestId) {
          return;
        }
        previewStatus.className = "hint error";
        previewStatus.textContent = t("Náhled se nepodařilo vytvořit: {0}", error.message);
      }
    }


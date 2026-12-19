import { jsPDF } from 'jspdf';
import { Donation } from '../shared/types';

export function downloadImpactCertificatePdf(donation: Donation): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Soft lilac parchment background
  doc.setFillColor(250, 248, 252);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Royal Violet outer border & Orchid Plum inner border
  doc.setDrawColor(109, 40, 217);
  doc.setLineWidth(4);
  doc.rect(28, 28, pageWidth - 56, pageHeight - 56);

  doc.setDrawColor(162, 28, 175);
  doc.setLineWidth(1.5);
  doc.rect(38, 38, pageWidth - 76, pageHeight - 76);

  // Header brand
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(109, 40, 217);
  doc.text('ANNADAAN RUSH · FOOD SHARING NETWORK', pageWidth / 2, 86, { align: 'center' });

  doc.setFontSize(32);
  doc.setTextColor(29, 21, 48);
  doc.text('Thank You Certificate', pageWidth / 2, 134, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(92, 82, 114);
  doc.text('This certificate thanks the kind donor who shared extra food in time:', pageWidth / 2, 174, {
    align: 'center',
  });

  // Donor organization / anonymous label
  const donorDisplay = donation.isAnonymous ? 'Anonymous Kind Donor' : `${donation.donorOrg} (${donation.donorName})`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(134, 25, 143);
  doc.text(donorDisplay, pageWidth / 2, 214, { align: 'center' });

  // Details block
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(1);
  doc.roundedRect(90, 246, pageWidth - 180, 145, 8, 8, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(29, 21, 48);
  doc.text(`Food: ${donation.foodTitle}`, 120, 280);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(59, 48, 84);
  doc.text(`Amount Saved: ${donation.quantityKg} kg (${donation.platesEstimate} warm meals)`, 120, 310);
  doc.text(`Delivered To: ${donation.targetNgoName ?? donation.compostPartnerName ?? 'Shelter'}`, 120, 336);
  doc.text(
    `Riders: ${donation.assignedRiderNames.length > 0 ? donation.assignedRiderNames.join(', ') : 'AnnaDaan Riders'}`,
    120,
    362
  );

  doc.setFont('courier', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(109, 40, 217);
  doc.text(`Passport ID: ${donation.passportCode}`, pageWidth - 120, 280, { align: 'right' });
  doc.text(`Time Taken: ${donation.rescueMinutes ?? 24} mins`, pageWidth - 120, 310, { align: 'right' });
  doc.text(`CO2 Saved: ${(donation.quantityKg * 2.5).toFixed(1)} kg`, pageWidth - 120, 336, { align: 'right' });
  doc.text(`Status: ${donation.status.toUpperCase()}`, pageWidth - 120, 362, { align: 'right' });

  // Footer signatures
  const dateStr = new Date(donation.createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(92, 82, 114);
  doc.text(`Given on ${dateStr} · Bengaluru Food Sharing`, 90, 456);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(29, 21, 48);
  doc.text('AnnaDaan Rush Team', pageWidth - 90, 456, { align: 'right' });

  doc.save(`AnnaDaan-Impact-${donation.passportCode}.pdf`);
}

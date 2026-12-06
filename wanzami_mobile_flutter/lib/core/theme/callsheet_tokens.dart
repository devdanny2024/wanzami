import 'package:flutter/material.dart';

/// Cinema tokens. The Cs prefix remains for compatibility with existing screens.
class CsTokens {
  CsTokens._();
  static const paper = Color(0xFF0C0D0F);
  static const panel = Color(0xFF17191C);
  static const ink = Color(0xFFF4F2ED);
  static const inkSoft = Color(0xFFD5D6D9);
  static const mutedInk = Color(0xFFACB0B7);
  static const cinema = paper;
  static const cinemaPanel = panel;
  static const mutedOnDark = mutedInk;
  static const brand = Color(0xFFFD7E14);
  static const rust = brand;
  static const onBrand = paper;
  static const borderColor = Color(0xFF2A2D33);
  static const borderWidth = 1.0;
  static const borderWidthHeavy = 1.0;
  static BorderSide side([double width = borderWidth]) =>
      const BorderSide(color: borderColor);
  static Border border([double width = borderWidth]) =>
      Border.fromBorderSide(side());
  static List<BoxShadow> hardShadow([double offset = 4]) => const [];
  static TextStyle display(
          {double size = 32, Color color = ink, double height = 1.1}) =>
      TextStyle(
        fontFamily: 'Inter',
        fontSize: size,
        color: color,
        height: height,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.8,
      );
  static TextStyle mono(
          {double size = 12,
          Color color = mutedInk,
          FontWeight weight = FontWeight.w500}) =>
      TextStyle(
        fontFamily: 'Inter',
        fontSize: size,
        color: color,
        height: 1.45,
        fontWeight: weight,
      );
  static const body =
      TextStyle(fontFamily: 'Inter', fontSize: 15, color: inkSoft, height: 1.6);
  static const bodyBold = TextStyle(
      fontFamily: 'Inter',
      fontSize: 15,
      color: ink,
      height: 1.4,
      fontWeight: FontWeight.w600);
  static const spacingXs = 8.0;
  static const spacingSm = 12.0;
  static const spacingMd = 16.0;
  static const spacingLg = 24.0;
  static const spacingXl = 32.0;
  static const touchTarget = 52.0;
}

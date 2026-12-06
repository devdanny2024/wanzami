import 'package:flutter/material.dart';

import 'app_tokens.dart';

class AppTheme {
  AppTheme._();

  static ThemeData dark() {
    final base = ThemeData(
        brightness: Brightness.dark, useMaterial3: true, fontFamily: 'Inter');

    return base.copyWith(
      scaffoldBackgroundColor: AppTokens.background,
      appBarTheme: const AppBarTheme(
          backgroundColor: AppTokens.background,
          foregroundColor: AppTokens.primaryText,
          elevation: 0,
          scrolledUnderElevation: 0),
      dialogTheme: DialogThemeData(
          backgroundColor: AppTokens.surface,
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(20))),
      bottomSheetTheme:
          const BottomSheetThemeData(backgroundColor: AppTokens.surface),
      dividerColor: AppTokens.border,
      iconButtonTheme: IconButtonThemeData(
          style: IconButton.styleFrom(
              minimumSize: const Size(48, 48),
              foregroundColor: AppTokens.primaryText)),
      outlinedButtonTheme: OutlinedButtonThemeData(
          style: OutlinedButton.styleFrom(
              minimumSize: const Size(48, 52),
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
              foregroundColor: AppTokens.primaryText,
              side: const BorderSide(color: AppTokens.border))),
      textButtonTheme: TextButtonThemeData(
          style: TextButton.styleFrom(
              minimumSize: const Size(48, 48),
              foregroundColor: AppTokens.brandOrange)),
      colorScheme: base.colorScheme.copyWith(
        brightness: Brightness.dark,
        primary: AppTokens.brandOrange,
        secondary: AppTokens.brandGold,
        surface: AppTokens.surface,
      ),
      textTheme: base.textTheme.copyWith(
        headlineLarge: const TextStyle(
          color: AppTokens.primaryText,
          fontSize: AppTokens.titleLg,
          fontWeight: FontWeight.w700,
          height: 1.2,
        ),
        headlineMedium: const TextStyle(
          color: AppTokens.primaryText,
          fontSize: AppTokens.titleMd,
          fontWeight: FontWeight.w700,
          height: 1.25,
        ),
        bodyLarge: const TextStyle(
          color: AppTokens.primaryText,
          fontSize: AppTokens.bodyMd,
        ),
        bodyMedium: const TextStyle(
          color: AppTokens.secondaryText,
          fontSize: AppTokens.bodySm,
          height: 1.4,
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppTokens.surface,
        hintStyle: const TextStyle(color: AppTokens.secondaryText),
        labelStyle: const TextStyle(color: AppTokens.primaryText),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppTokens.radiusMd),
          borderSide: const BorderSide(color: AppTokens.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppTokens.radiusMd),
          borderSide: const BorderSide(color: AppTokens.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppTokens.radiusMd),
          borderSide: const BorderSide(color: AppTokens.brandOrange),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: AppTokens.brandOrange,
          foregroundColor: AppTokens.onBrandOrange,
          minimumSize: const Size(48, 56),
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppTokens.radiusMd),
          ),
          textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16),
        ),
      ),
    );
  }
}

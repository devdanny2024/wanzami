import 'package:flutter/material.dart';
import '../theme/callsheet_tokens.dart';

/// Shared Cinema components; legacy class names preserve screen integration.
class CsBox extends StatelessWidget {
  const CsBox(
      {super.key,
      required this.child,
      this.color = CsTokens.paper,
      this.shadow = 0,
      this.rotation = 0,
      this.borderWidth = CsTokens.borderWidth,
      this.padding});
  final Widget child;
  final Color color;
  final double shadow, rotation, borderWidth;
  final EdgeInsetsGeometry? padding;
  @override
  Widget build(BuildContext context) => Container(
        clipBehavior: Clip.antiAlias,
        padding: padding,
        decoration: BoxDecoration(
            color: color,
            border: CsTokens.border(),
            borderRadius: BorderRadius.circular(12)),
        child: child,
      );
}

class CsSlug extends StatelessWidget {
  const CsSlug(this.text,
      {super.key, this.color = CsTokens.mutedInk, this.size = 12});
  final String text;
  final Color color;
  final double size;
  @override
  Widget build(BuildContext context) =>
      Text(text, style: CsTokens.mono(size: size, color: color));
}

class CsSticker extends StatelessWidget {
  const CsSticker(this.text, {super.key, this.rotation = 0});
  final String text;
  final double rotation;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
            color: CsTokens.brand, borderRadius: BorderRadius.circular(6)),
        child: Text(text,
            style: const TextStyle(
                color: CsTokens.onBrand,
                fontSize: 11,
                fontWeight: FontWeight.w700)),
      );
}

class CsStamp extends StatelessWidget {
  const CsStamp(this.text, {super.key, this.rotation = 0});
  final String text;
  final double rotation;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
            color: const Color(0x1AFD7E14),
            borderRadius: BorderRadius.circular(6)),
        child: Text(text,
            style: CsTokens.mono(
                size: 11, color: CsTokens.brand, weight: FontWeight.w600)),
      );
}

class CsSpecRow extends StatelessWidget {
  const CsSpecRow(this.label, this.value, {super.key});
  final String label, value;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(children: [
          Text(label, style: CsTokens.mono()),
          const SizedBox(width: 20),
          Expanded(
              child: Text(value,
                  textAlign: TextAlign.end, style: CsTokens.bodyBold))
        ]),
      );
}

class CsSprockets extends StatelessWidget {
  const CsSprockets({super.key});
  @override
  Widget build(BuildContext context) => const SizedBox.shrink();
}

class CsFilmStrip extends StatelessWidget {
  const CsFilmStrip(
      {super.key,
      required this.caption,
      required this.height,
      required this.itemCount,
      required this.itemBuilder});
  final String caption;
  final double height;
  final int itemCount;
  final IndexedWidgetBuilder itemBuilder;
  @override
  Widget build(BuildContext context) =>
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 14),
            child: Text(caption, style: CsTokens.display(size: 22))),
        SizedBox(
            height: height,
            child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                scrollDirection: Axis.horizontal,
                itemCount: itemCount,
                separatorBuilder: (_, __) => const SizedBox(width: 12),
                itemBuilder: itemBuilder)),
      ]);
}

class CsTicketButton extends StatelessWidget {
  const CsTicketButton(
      {super.key,
      required this.slug,
      required this.title,
      required this.onTap,
      this.icon = Icons.local_activity_outlined,
      this.enabled = true});
  final String slug, title;
  final VoidCallback onTap;
  final IconData icon;
  final bool enabled;
  @override
  Widget build(BuildContext context) => SizedBox(
      width: double.infinity,
      child: FilledButton(
        onPressed: enabled ? onTap : null,
        child: Row(children: [
          Icon(icon, size: 24),
          const SizedBox(width: 14),
          Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                Text(title,
                    style: const TextStyle(
                        fontSize: 16, fontWeight: FontWeight.w700)),
                const SizedBox(height: 3),
                Text(slug,
                    style: const TextStyle(
                        fontSize: 11, fontWeight: FontWeight.w500)),
              ]))
        ]),
      ));
}

class CsButton extends StatelessWidget {
  const CsButton(this.label,
      {super.key,
      required this.onTap,
      this.primary = true,
      this.expand = false,
      this.enabled = true});
  final String label;
  final VoidCallback onTap;
  final bool primary, expand, enabled;
  @override
  Widget build(BuildContext context) {
    final button = primary
        ? FilledButton(onPressed: enabled ? onTap : null, child: Text(label))
        : OutlinedButton(onPressed: enabled ? onTap : null, child: Text(label));
    return expand ? SizedBox(width: double.infinity, child: button) : button;
  }
}

class CsNavBar extends StatelessWidget {
  const CsNavBar(
      {super.key,
      required this.items,
      required this.selectedIndex,
      required this.onSelect});
  final List<CsNavItem> items;
  final int selectedIndex;
  final ValueChanged<int> onSelect;
  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: const BoxDecoration(
            border: Border(top: BorderSide(color: CsTokens.borderColor))),
        child: NavigationBar(
          height: 72,
          backgroundColor: CsTokens.paper,
          surfaceTintColor: Colors.transparent,
          indicatorColor: const Color(0x1AFD7E14),
          selectedIndex: selectedIndex,
          onDestinationSelected: onSelect,
          labelTextStyle: WidgetStateProperty.resolveWith((states) => TextStyle(
              fontFamily: 'Inter',
              fontSize: 11,
              color: states.contains(WidgetState.selected)
                  ? CsTokens.brand
                  : CsTokens.mutedInk,
              fontWeight: FontWeight.w600)),
          destinations: items
              .map((item) => NavigationDestination(
                  icon: Icon(item.icon, color: CsTokens.mutedInk, size: 23),
                  selectedIcon:
                      Icon(item.selectedIcon, color: CsTokens.brand, size: 23),
                  label: item.label))
              .toList(),
        ),
      );
}

class CsNavItem {
  const CsNavItem(this.icon, this.selectedIcon, this.label);
  final IconData icon, selectedIcon;
  final String label;
}

class CsPageHeader extends StatelessWidget {
  const CsPageHeader(
      {super.key, required this.title, this.chip, this.trailing});
  final String title;
  final String? chip;
  final Widget? trailing;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 22, 64, 18),
        child: Row(children: [
          Expanded(child: Text(title, style: CsTokens.display(size: 26))),
          if (trailing != null) trailing!
        ]),
      );
}

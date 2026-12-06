import 'package:flutter/material.dart';

import '../../../core/theme/app_tokens.dart';
import '../../../core/widgets/wanzami_kit.dart';
import 'auth_controller.dart';

class OnboardingPage extends StatefulWidget {
  const OnboardingPage(
      {super.key, required this.controller, required this.onDone});

  final AuthController controller;
  final VoidCallback onDone;

  @override
  State<OnboardingPage> createState() => _OnboardingPageState();
}

class _OnboardingPageState extends State<OnboardingPage> {
  final Set<String> _genres = <String>{};
  final List<String> _allGenres = const [
    'Action',
    'Comedy',
    'Drama',
    'Horror',
    'Romance',
    'Sci-Fi',
    'Thriller',
    'Documentary',
    'Animation',
    'Fantasy',
  ];
  final List<String> _sources = const [
    'social',
    'friend',
    'search',
    'ad',
    'youtube',
    'podcast',
    'article',
    'other'
  ];
  final _other = TextEditingController();
  String _source = '';

  @override
  void dispose() {
    _other.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_genres.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Select at least one genre')));
      return;
    }
    if (_source.isEmpty || (_source == 'other' && _other.text.trim().isEmpty)) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Tell us how you heard about Wanzami')));
      return;
    }

    await widget.controller.completeOnboarding(
      preferredGenres: _genres.toList(),
      heardFrom: _source == 'other' ? _other.text.trim() : _source,
    );

    if (!mounted) return;
    if (widget.controller.status == AuthStatus.error) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
            content: Text(widget.controller.errorMessage ??
                'Failed to save preferences')),
      );
      return;
    }
    widget.onDone();
  }

  int _step = 0;
  @override
  Widget build(BuildContext context) {
    final loading = widget.controller.status == AuthStatus.loading;
    return Scaffold(
        appBar: AppBar(title: const Text('Make it your cinema')),
        body: SafeArea(
            child: Column(children: [
          Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: LinearProgressIndicator(
                  value: (_step + 1) / 2,
                  color: AppTokens.brandOrange,
                  backgroundColor: AppTokens.border,
                  minHeight: 3)),
          Expanded(
              child: ListView(padding: const EdgeInsets.all(24), children: [
            Text(_step == 0 ? 'What moves you?' : 'How did you find us?',
                style: const TextStyle(
                    fontSize: 32,
                    fontWeight: FontWeight.w700,
                    color: AppTokens.primaryText,
                    letterSpacing: -1)),
            const SizedBox(height: 12),
            Text(
                _step == 0
                    ? 'Choose the stories you love. We’ll take it from here.'
                    : 'One last thing before the opening scene.',
                style: const TextStyle(
                    fontSize: 15, height: 1.5, color: AppTokens.secondaryText)),
            const SizedBox(height: 30),
            if (_step == 0)
              Wrap(
                  spacing: 10,
                  runSpacing: 12,
                  children: _allGenres
                      .map((g) => _SelectChip(
                          label: g,
                          selected: _genres.contains(g),
                          onTap: () => setState(() => _genres.contains(g)
                              ? _genres.remove(g)
                              : _genres.add(g))))
                      .toList())
            else ...[
              ..._sources.map((source) => _SourceTile(
                  label: source[0].toUpperCase() + source.substring(1),
                  selected: _source == source,
                  onTap: () => setState(() => _source = source))),
              if (_source == 'other')
                TextField(
                    controller: _other,
                    decoration: const InputDecoration(
                        labelText: 'Where did you hear about Wanzami?')),
            ],
          ])),
          Padding(
              padding: const EdgeInsets.fromLTRB(24, 12, 24, 24),
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    FilledButton(
                        onPressed: loading
                            ? null
                            : () {
                                if (_step == 0) {
                                  if (_genres.isEmpty) {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                        const SnackBar(
                                            content: Text(
                                                'Choose at least one genre to continue.')));
                                    return;
                                  }
                                  setState(() => _step = 1);
                                } else {
                                  _save();
                                }
                              },
                        child: Text(loading
                            ? 'Saving your preferences…'
                            : _step == 0
                                ? 'Continue'
                                : 'Find my next story')),
                    if (_step > 0)
                      TextButton(
                          onPressed:
                              loading ? null : () => setState(() => _step = 0),
                          child: const Text('Back')),
                  ])),
        ])));
  }
}

class _SelectChip extends StatelessWidget {
  const _SelectChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Pressable(
      scale: 0.95,
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        decoration: BoxDecoration(
          color: selected ? null : AppTokens.surface,
          gradient: selected ? AppTokens.brandGradient : null,
          borderRadius: BorderRadius.circular(AppTokens.radiusPill),
          border: Border.all(
            color: selected ? Colors.transparent : AppTokens.border,
          ),
          boxShadow: selected ? AppTokens.brandGlow : null,
        ),
        child: Text(
          label,
          style: TextStyle(
            color: selected ? AppTokens.onBrandOrange : AppTokens.secondaryText,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            fontSize: 14,
          ),
        ),
      ),
    );
  }
}

class _SourceTile extends StatelessWidget {
  const _SourceTile({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppTokens.spacingXs),
      child: Pressable(
        scale: 0.98,
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          decoration: BoxDecoration(
            color: AppTokens.surface,
            borderRadius: BorderRadius.circular(AppTokens.radiusMd),
            border: Border.all(
              color: selected ? AppTokens.brandOrange : AppTokens.border,
            ),
          ),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  label,
                  style: TextStyle(
                    color: selected
                        ? AppTokens.primaryText
                        : AppTokens.secondaryText,
                    fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                    fontSize: 15,
                  ),
                ),
              ),
              Icon(
                selected
                    ? Icons.radio_button_checked
                    : Icons.radio_button_unchecked,
                color: selected ? AppTokens.brandOrange : AppTokens.mutedText,
                size: 22,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

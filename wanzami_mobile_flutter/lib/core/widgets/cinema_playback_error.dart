import 'package:flutter/material.dart';
import '../theme/callsheet_tokens.dart';

/// Keep a failed stream recoverable without exposing playback URLs or tokens.
class CinemaPlaybackError extends StatelessWidget {
  const CinemaPlaybackError({super.key, required this.onRetry});
  final VoidCallback onRetry;
  @override
  Widget build(BuildContext context) => Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 64, 24, 24),
          child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Text('Playback interrupted',
                    textAlign: TextAlign.center,
                    style: CsTokens.display(size: 22)),
                const SizedBox(height: 12),
                const Text(
                    'Please retry. If this continues, try another device or return to the film.',
                    textAlign: TextAlign.center,
                    style: CsTokens.body),
                const SizedBox(height: 20),
                FilledButton.icon(
                    onPressed: onRetry,
                    icon: const Icon(Icons.refresh_rounded),
                    label: const Text('Retry playback')),
              ])),
        ),
      );
}

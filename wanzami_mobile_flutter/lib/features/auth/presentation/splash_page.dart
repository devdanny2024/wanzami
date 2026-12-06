import 'package:flutter/material.dart';
import '../../../core/theme/callsheet_tokens.dart';

/// Premiere: the mark emerges from cinema black, without blocking app startup.
class SplashPage extends StatelessWidget {
  const SplashPage({super.key});
  @override
  Widget build(BuildContext context) {
    final reducedMotion = MediaQuery.disableAnimationsOf(context);
    return Scaffold(
        backgroundColor: CsTokens.paper,
        body: Stack(children: [
          Center(
              child: TweenAnimationBuilder<double>(
                  tween: Tween(begin: reducedMotion ? 1 : 0, end: 1),
                  duration: Duration(milliseconds: reducedMotion ? 0 : 1400),
                  curve: Curves.easeOutCubic,
                  builder: (_, value, child) => Opacity(
                      opacity: value,
                      child: Transform.scale(
                          scale: .92 + value * .08, child: child)),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    Image.asset('assets/images/wanzami_logo.png',
                        width: 100, height: 100),
                    const SizedBox(height: 26),
                    Text('WANZAMI', style: CsTokens.display(size: 30)),
                    const SizedBox(height: 14),
                    const Text('African stories. A global stage.',
                        style: CsTokens.body),
                  ]))),
          const Positioned(
              bottom: 70,
              left: 0,
              right: 0,
              child: Center(
                  child: SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                          strokeWidth: 2, color: CsTokens.brand)))),
        ]));
  }
}

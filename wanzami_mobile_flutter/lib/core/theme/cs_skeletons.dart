import 'package:flutter/material.dart';
import 'callsheet_tokens.dart';

/// Quiet Cinema placeholders, respecting the device's reduced-motion setting.
class CsDevelopingSkeleton extends StatefulWidget {
  const CsDevelopingSkeleton(
      {super.key, this.animate = true, this.label = 'Loading'});
  final bool animate;
  final String label;
  @override
  State<CsDevelopingSkeleton> createState() => _SkeletonState();
}

class _SkeletonState extends State<CsDevelopingSkeleton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
      vsync: this, duration: const Duration(milliseconds: 1500));
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (widget.animate && !MediaQuery.disableAnimationsOf(context)) {
      _controller.repeat(reverse: true);
    } else {
      _controller.stop();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
      animation: _controller,
      builder: (_, __) => DecoratedBox(
            decoration: BoxDecoration(
                color: Color.lerp(CsTokens.panel, CsTokens.borderColor,
                    _controller.value * .5)),
            child: widget.animate
                ? null
                : Center(
                    child: Icon(Icons.local_movies_outlined,
                        color: CsTokens.mutedInk.withValues(alpha: .4),
                        size: 28)),
          ));
}

class CsCountdownSkeleton extends StatelessWidget {
  const CsCountdownSkeleton({super.key});
  @override
  Widget build(BuildContext context) => const CsDevelopingSkeleton();
}

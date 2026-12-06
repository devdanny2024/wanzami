import 'package:flutter/material.dart';
import '../theme/callsheet_tokens.dart';

class CinemaField extends StatefulWidget {
  const CinemaField(
      {super.key,
      required this.label,
      required this.controller,
      this.password = false,
      this.email = false,
      this.onSubmitted,
      this.minimumPasswordLength = 1});
  final int minimumPasswordLength;
  final String label;
  final TextEditingController controller;
  final bool password, email;
  final ValueChanged<String>? onSubmitted;
  @override
  State<CinemaField> createState() => _CinemaFieldState();
}

class _CinemaFieldState extends State<CinemaField> {
  bool _hidden = true;
  @override
  Widget build(BuildContext context) => TextFormField(
        controller: widget.controller,
        keyboardType:
            widget.email ? TextInputType.emailAddress : TextInputType.text,
        textCapitalization: widget.email || widget.password
            ? TextCapitalization.none
            : TextCapitalization.words,
        autocorrect: !widget.email && !widget.password,
        autofillHints: widget.password
            ? const [AutofillHints.password]
            : widget.email
                ? const [AutofillHints.email]
                : const [AutofillHints.name],
        obscureText: widget.password && _hidden,
        onFieldSubmitted: widget.onSubmitted,
        style: CsTokens.bodyBold,
        decoration: InputDecoration(
            labelText: widget.label,
            contentPadding:
                const EdgeInsets.symmetric(horizontal: 18, vertical: 20),
            suffixIcon: widget.password
                ? IconButton(
                    tooltip: _hidden ? 'Show password' : 'Hide password',
                    onPressed: () => setState(() => _hidden = !_hidden),
                    icon: Icon(
                        _hidden
                            ? Icons.visibility_outlined
                            : Icons.visibility_off_outlined,
                        size: 20))
                : null),
        validator: (value) {
          final text = (value ?? '').trim();
          if (text.isEmpty) return 'Enter your ${widget.label.toLowerCase()}';
          if (widget.email &&
              !RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(text)) {
            return 'Enter a valid email address';
          }
          if (widget.password && text.length < widget.minimumPasswordLength) {
            return 'Use at least ${widget.minimumPasswordLength} characters';
          }
          return null;
        },
      );
}

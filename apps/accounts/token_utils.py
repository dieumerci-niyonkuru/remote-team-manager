"""Shared helper for revoking a user's outstanding refresh tokens.

Used after a password change/reset so a stolen token stops working the
moment the real owner secures their account, instead of staying valid
for the rest of its 7-day lifetime.
"""


def revoke_all_tokens(user):
    from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken

    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)

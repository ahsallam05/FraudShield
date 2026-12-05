"""Shared model package for FraudShield.

``model.features`` holds the feature-engineering function and the
``Preprocessor`` class shared by the notebook (which writes that module via
``%%writefile``) and the backend app (which loads the exported preprocessor /
model pickles). Kept free of imports so unpickling stays lightweight.
"""

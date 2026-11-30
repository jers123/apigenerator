package org.jers.apigenerator.core.model;

import org.junit.jupiter.api.Test;

import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;

class ScalarTypeTest {

    @Test
    void onlyTextIntegersAndUuidCanBeIds() {
        assertThat(Arrays.stream(ScalarType.values()).filter(ScalarType::isIdCapable))
                .containsExactlyInAnyOrder(ScalarType.STRING, ScalarType.INTEGER, ScalarType.LONG, ScalarType.SHORT,
                        ScalarType.UUID);
    }

    @Test
    void eachFamilyAcceptsItsOwnConstraints() {
        assertThat(ScalarType.STRING.acceptsTextRules()).isTrue();
        assertThat(ScalarType.STRING.acceptsLength()).isTrue();
        assertThat(ScalarType.STRING.acceptsRange()).isFalse();

        assertThat(ScalarType.INTEGER.acceptsRange()).isTrue();
        assertThat(ScalarType.INTEGER.acceptsDigits()).isFalse();
        assertThat(ScalarType.BIG_INTEGER.acceptsRange()).isTrue();

        assertThat(ScalarType.BIG_DECIMAL.acceptsRange()).isTrue();
        assertThat(ScalarType.BIG_DECIMAL.acceptsDigits()).isTrue();
        assertThat(ScalarType.FLOAT.acceptsRange()).isTrue();

        assertThat(ScalarType.LOCAL_DATE.acceptsTemporalRule()).isTrue();
        assertThat(ScalarType.ZONED_DATE_TIME.acceptsTemporalRule()).isTrue();
        assertThat(ScalarType.YEAR.acceptsTemporalRule()).isTrue();
        assertThat(ScalarType.LOCAL_TIME.acceptsTemporalRule()).isFalse();
        assertThat(ScalarType.OFFSET_TIME.acceptsTemporalRule()).isFalse();
        assertThat(ScalarType.DURATION.acceptsTemporalRule() || ScalarType.DURATION.acceptsRange()).isFalse();
        assertThat(ScalarType.BOOLEAN.acceptsTextRules() || ScalarType.BOOLEAN.acceptsRange()).isFalse();
    }

    @Test
    void binaryDataAcceptsLengthButNotPatterns() {
        assertThat(ScalarType.BYTES.acceptsLength()).isTrue();
        assertThat(ScalarType.BYTES.acceptsTextRules()).isFalse();
        assertThat(ScalarType.BYTES.getJavaType()).isEqualTo("byte[]");
    }

    @Test
    void onlyLongTextIsALob() {
        assertThat(Arrays.stream(ScalarType.values()).filter(ScalarType::isLob)).containsExactly(ScalarType.TEXT);
        assertThat(ScalarType.TEXT.getJavaType()).isEqualTo("String");
        assertThat(ScalarType.TEXT.acceptsTextRules()).isTrue();
    }

    @Test
    void javaLangTypesAndArraysNeedNoImport() {
        assertThat(ScalarType.STRING.getImportName()).isNull();
        assertThat(ScalarType.LONG.getImportName()).isNull();
        assertThat(ScalarType.SHORT.getImportName()).isNull();
        assertThat(ScalarType.BYTES.getImportName()).isNull();
        assertThat(ScalarType.BIG_DECIMAL.getImportName()).isEqualTo("java.math.BigDecimal");
        assertThat(ScalarType.BIG_INTEGER.getImportName()).isEqualTo("java.math.BigInteger");
        assertThat(ScalarType.OFFSET_DATE_TIME.getImportName()).isEqualTo("java.time.OffsetDateTime");
        assertThat(ScalarType.DURATION.getImportName()).isEqualTo("java.time.Duration");
        assertThat(ScalarType.UUID.getImportName()).isEqualTo("java.util.UUID");
    }

    @Test
    void exampleValuesAreFixedSoGeneratedTestsAreRepeatable() {
        assertThat(ScalarType.values())
                .allSatisfy(type -> assertThat(type.getExampleValue()).doesNotContain("now()"));
    }
}